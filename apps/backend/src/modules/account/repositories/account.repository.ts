import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  CHECKOUT_OPEN_FOR_MS,
  DeletionBlocker,
  DeletionPlan,
  OpenPayment,
  OrganizedEvent,
  OwnedGroup,
} from '@/modules/account/domain/account';
import { AccountExport } from '@/modules/account/domain/account-export';
import { Injectable } from '@nestjs/common';

// ADR-0036: the export reads, and the deletion removes, rows of nearly
// every table that points at a user. It lives in one repository because the
// deletion is one transaction: either the whole account goes, or none of it.
type Db = PrismaService | Prisma.TransactionClient;

/** What the deletion decides on, read together. */
export type DeletionFacts = {
  events: OrganizedEvent[];
  groups: OwnedGroup[];
  openPayments: OpenPayment[];
};

/** Either what stops the deletion, or what it does to what the person organizes. */
export type DeletionDecision =
  { blockers: DeletionBlocker[] } | { plan: DeletionPlan };

/** How often the deletion is tried again when Postgres aborts it for a concurrent write. */
const DELETE_ATTEMPTS = 3;
/** A big account (many events to hand over) outlasts the default 5 s of a transaction. */
const DELETE_TIMEOUT_MS = 15_000;

@Injectable()
export class AccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * ADR-0051: the events still to come where the person holds a seat, so
   * the seats go to the substitutes once the account is gone.
   */
  async upcomingSeatEventIds(userId: string, now: Date): Promise<string[]> {
    const seats = await this.prisma.participation.findMany({
      where: {
        userId,
        status: 'APPROVED',
        event: { status: 'PUBLISHED', startAt: { gt: now } },
      },
      select: { eventId: true },
    });
    return seats.map((seat) => seat.eventId);
  }

  /** Whether the account can sign in with a password (not only with Google). */
  async hasPassword(userId: string): Promise<boolean> {
    const account = await this.prisma.account.findFirst({
      where: { userId, providerId: 'credential', password: { not: null } },
      select: { id: true },
    });
    return account !== null;
  }

  async organizedEvents(
    userId: string,
    db: Db = this.prisma,
  ): Promise<OrganizedEvent[]> {
    const rows = await db.event.findMany({
      where: { organizerId: userId },
      select: {
        id: true,
        title: true,
        status: true,
        startAt: true,
        endAt: true,
        coOrganizers: { select: { id: true }, orderBy: { id: 'asc' } },
      },
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      startAt: row.startAt,
      endAt: row.endAt,
      coOrganizerIds: row.coOrganizers.map((user) => user.id),
    }));
  }

  async ownedGroups(
    userId: string,
    db: Db = this.prisma,
  ): Promise<OwnedGroup[]> {
    const rows = await db.group.findMany({
      where: { memberships: { some: { userId, role: 'OWNER' } } },
      select: {
        id: true,
        name: true,
        status: true,
        memberships: {
          where: { userId: { not: userId } },
          select: { userId: true, role: true },
          orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      adminIds: row.memberships
        .filter((membership) => membership.role === 'ADMIN')
        .map((membership) => membership.userId),
      otherMemberCount: row.memberships.length,
    }));
  }

  /**
   * The payments the gateway has not settled: a checkout that can still be
   * finished, a refund to retry. An abandoned checkout is not one: it never
   * ends by itself, and waiting for it would block the deletion for ever.
   */
  async openPayments(
    userId: string,
    now: Date,
    db: Db = this.prisma,
  ): Promise<OpenPayment[]> {
    const rows = await db.payment.findMany({
      where: {
        userId,
        OR: [
          { status: 'REFUND_PENDING' },
          {
            status: 'PENDING',
            createdAt: { gt: new Date(now.getTime() - CHECKOUT_OPEN_FOR_MS) },
          },
        ],
      },
      select: { id: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows;
  }

  /**
   * Everything that is the person's own, for the download. The other people
   * in it are left out: a rating says which event, not about whom.
   */
  async exportOf(userId: string): Promise<AccountExport | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        interests: {
          select: {
            activity: { select: { name: true } },
            level: { select: { name: true } },
          },
          orderBy: { activity: { name: 'asc' } },
        },
        groupMemberships: {
          select: {
            role: true,
            joinedAt: true,
            group: { select: { name: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        membershipRequests: {
          select: {
            status: true,
            message: true,
            requestedAt: true,
            group: { select: { name: true } },
          },
          orderBy: { requestedAt: 'asc' },
        },
        organizedEvents: {
          select: {
            title: true,
            startAt: true,
            createdAt: true,
            status: true,
            description: true,
            equipment: true,
            notes: true,
            cancellationNote: true,
            cancelledAt: true,
          },
          orderBy: { startAt: 'asc' },
        },
        coOrganizedEvents: {
          select: { title: true, startAt: true, createdAt: true, status: true },
          orderBy: { startAt: 'asc' },
        },
        participations: {
          select: {
            status: true,
            createdAt: true,
            cancelledAt: true,
            cancellationMessage: true,
            attended: true,
            event: { select: { title: true, startAt: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        participationRequests: {
          select: {
            status: true,
            message: true,
            requestedAt: true,
            event: { select: { title: true, startAt: true } },
          },
          orderBy: { requestedAt: 'asc' },
        },
        eventInterests: {
          select: {
            createdAt: true,
            event: { select: { title: true, startAt: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
        givenRatings: {
          select: {
            stars: true,
            comment: true,
            createdAt: true,
            participation: { select: { event: { select: { title: true } } } },
          },
          orderBy: { createdAt: 'asc' },
        },
        subscription: true,
        payments: {
          select: {
            type: true,
            status: true,
            amount: true,
            currency: true,
            cardLast4: true,
            periodStart: true,
            periodEnd: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'asc' },
        },
        sentEventMessages: {
          select: {
            body: true,
            createdAt: true,
            event: { select: { title: true } },
            pollOptions: {
              select: { label: true },
              orderBy: { position: 'asc' },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        eventMessageReactions: {
          select: {
            emoji: true,
            message: { select: { event: { select: { title: true } } } },
          },
        },
        eventPollVotes: {
          select: {
            option: { select: { label: true } },
            message: { select: { event: { select: { title: true } } } },
          },
        },
        filedReports: {
          select: { text: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        // ADR-0049: only what the person wrote, never the friend's words.
        sentDirectMessages: {
          select: { body: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        directMessageReactions: {
          select: { reaction: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!user) return null;

    const ownedGroups = await this.prisma.group.findMany({
      where: { memberships: { some: { userId, role: 'OWNER' } } },
      select: { name: true, description: true, tagline: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const profile: AccountExport['profile'] = [
      { field: 'id', value: user.id },
      { field: 'nickname', value: user.displayUsername ?? user.name },
      { field: 'email', value: user.email },
      { field: 'email_verified', value: user.emailVerified },
      { field: 'created_at', value: user.createdAt },
      { field: 'image', value: user.image },
      { field: 'profile_cover', value: user.profileCover },
      { field: 'bio', value: user.bio },
      { field: 'birth_year', value: user.birthYear },
      { field: 'gender', value: user.gender },
      { field: 'phone', value: user.phone },
      { field: 'preferred_language', value: user.preferredLanguage },
      { field: 'prefers_online_events', value: user.prefersOnlineEvents },
      { field: 'travel_radius_km', value: user.travelRadiusKm },
      { field: 'home_street', value: user.homeStreet },
      { field: 'home_city', value: user.homeCity },
      { field: 'home_postal_code', value: user.homePostalCode },
      { field: 'home_country', value: user.homeCountry },
      { field: 'home_district', value: user.homeDistrict },
      { field: 'home_place_name', value: user.homePlaceName },
      { field: 'home_latitude', value: user.homeLatitude?.toString() },
      { field: 'home_longitude', value: user.homeLongitude?.toString() },
      { field: 'temporary_street', value: user.temporaryStreet },
      { field: 'temporary_city', value: user.temporaryCity },
      { field: 'temporary_postal_code', value: user.temporaryPostalCode },
      { field: 'temporary_country', value: user.temporaryCountry },
      { field: 'temporary_district', value: user.temporaryDistrict },
      { field: 'temporary_place_name', value: user.temporaryPlaceName },
      {
        field: 'temporary_latitude',
        value: user.temporaryLatitude?.toString(),
      },
      {
        field: 'temporary_longitude',
        value: user.temporaryLongitude?.toString(),
      },
      {
        field: 'temporary_location_valid_until',
        value: user.temporaryLocationValidUntil,
      },
      {
        field: 'friends_see_event_history',
        value: user.friendsSeeEventHistory,
      },
      {
        field: 'friends_see_upcoming_events',
        value: user.friendsSeeUpcomingEvents,
      },
      {
        field: 'disabled_notifications',
        value: user.disabledNotifications.join(' '),
      },
      { field: 'terms_accepted_at', value: user.termsAcceptedAt },
      { field: 'terms_version', value: user.termsVersion },
      { field: 'privacy_version', value: user.privacyVersion },
      { field: 'adulthood_confirmed_at', value: user.adulthoodConfirmedAt },
      ...user.interests.map((interest) => ({
        field: 'activity',
        value: interest.level
          ? `${interest.activity.name} (${interest.level.name})`
          : interest.activity.name,
      })),
    ];

    const groups: AccountExport['groups'] = [
      ...user.groupMemberships.map((membership) => ({
        group: membership.group.name,
        kind: 'MEMBERSHIP' as const,
        state: membership.role,
        date: membership.joinedAt,
      })),
      ...user.membershipRequests.map((request) => ({
        group: request.group.name,
        kind: 'MEMBERSHIP_REQUEST' as const,
        state: request.status,
        date: request.requestedAt,
      })),
    ];

    const events: AccountExport['events'] = [
      ...user.organizedEvents.map((event) => ({
        event: event.title,
        eventStartAt: event.startAt,
        kind: 'ORGANIZER' as const,
        state: event.status,
        date: event.createdAt,
      })),
      ...user.coOrganizedEvents.map((event) => ({
        event: event.title,
        eventStartAt: event.startAt,
        kind: 'CO_ORGANIZER' as const,
        state: event.status,
        date: event.createdAt,
      })),
      ...user.participations.map((participation) => ({
        event: participation.event.title,
        eventStartAt: participation.event.startAt,
        kind: 'PARTICIPATION' as const,
        state: participation.status,
        attended: participation.attended,
        date: participation.createdAt,
      })),
      ...user.participationRequests.map((request) => ({
        event: request.event.title,
        eventStartAt: request.event.startAt,
        kind: 'PARTICIPATION_REQUEST' as const,
        state: request.status,
        date: request.requestedAt,
      })),
      ...user.eventInterests.map((interest) => ({
        event: interest.event.title,
        eventStartAt: interest.event.startAt,
        kind: 'INTEREST' as const,
        state: null,
        date: interest.createdAt,
      })),
    ];

    const ratings: AccountExport['ratings'] = user.givenRatings.map(
      (rating) => ({
        event: rating.participation.event.title,
        stars: rating.stars,
        comment: rating.comment,
        date: rating.createdAt,
      }),
    );

    const subscription: AccountExport['subscription'] = [
      ...(user.subscription
        ? [
            {
              kind: 'SUBSCRIPTION' as const,
              type: null,
              status: user.subscription.status,
              amount: null,
              currency: null,
              cardLast4: user.subscription.paymentMethodLast4,
              periodStart: user.subscription.currentPeriodStart,
              periodEnd: user.subscription.currentPeriodEnd,
              date: user.subscription.createdAt,
            },
          ]
        : []),
      ...user.payments.map((payment) => ({
        kind: 'PAYMENT' as const,
        type: payment.type,
        status: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        cardLast4: payment.cardLast4,
        periodStart: payment.periodStart,
        periodEnd: payment.periodEnd,
        date: payment.createdAt,
      })),
    ];

    type Text = AccountExport['texts'][number];
    const text = (
      kind: Text['kind'],
      about: string | null,
      date: Date | null,
      value: string | null,
    ): Text[] => (value ? [{ kind, about, date, text: value }] : []);

    const texts: AccountExport['texts'] = [
      ...text('BIO', null, null, user.bio),
      ...user.organizedEvents.flatMap((event) => [
        ...text(
          'EVENT_DESCRIPTION',
          event.title,
          event.createdAt,
          event.description,
        ),
        ...text(
          'EVENT_EQUIPMENT',
          event.title,
          event.createdAt,
          event.equipment,
        ),
        ...text('EVENT_NOTES', event.title, event.createdAt, event.notes),
        ...text(
          'EVENT_CANCELLATION_NOTE',
          event.title,
          event.cancelledAt,
          event.cancellationNote,
        ),
      ]),
      ...ownedGroups.flatMap((group) => [
        ...text(
          'GROUP_DESCRIPTION',
          group.name,
          group.createdAt,
          group.description,
        ),
        ...text('GROUP_TAGLINE', group.name, group.createdAt, group.tagline),
      ]),
      ...user.participationRequests.flatMap((request) =>
        text(
          'PARTICIPATION_REQUEST_MESSAGE',
          request.event.title,
          request.requestedAt,
          request.message,
        ),
      ),
      ...user.participations.flatMap((participation) =>
        text(
          'PARTICIPATION_CANCELLATION_MESSAGE',
          participation.event.title,
          participation.cancelledAt,
          participation.cancellationMessage,
        ),
      ),
      ...user.membershipRequests.flatMap((request) =>
        text(
          'MEMBERSHIP_REQUEST_MESSAGE',
          request.group.name,
          request.requestedAt,
          request.message,
        ),
      ),
      ...user.givenRatings.flatMap((rating) =>
        text(
          'RATING_COMMENT',
          rating.participation.event.title,
          rating.createdAt,
          rating.comment ? `${rating.stars}/5: ${rating.comment}` : null,
        ),
      ),
      ...user.sentEventMessages.flatMap((message) =>
        text(
          'EVENT_MESSAGE',
          message.event.title,
          message.createdAt,
          [
            message.body,
            ...message.pollOptions.map((option) => `- ${option.label}`),
          ].join('\n'),
        ),
      ),
      ...user.eventMessageReactions.flatMap((reaction) =>
        text(
          'BOARD_REACTION',
          reaction.message.event.title,
          null,
          reaction.emoji,
        ),
      ),
      ...user.eventPollVotes.flatMap((vote) =>
        text('BOARD_VOTE', vote.message.event.title, null, vote.option.label),
      ),
      ...user.filedReports.flatMap((report) =>
        text('REPORT', null, report.createdAt, report.text),
      ),
      ...user.sentDirectMessages.flatMap((message) =>
        text('DIRECT_MESSAGE', null, message.createdAt, message.body),
      ),
      ...user.directMessageReactions.flatMap((reaction) =>
        text(
          'DIRECT_MESSAGE_REACTION',
          null,
          reaction.createdAt,
          reaction.reaction,
        ),
      ),
    ];

    return { profile, groups, events, ratings, subscription, texts };
  }

  /**
   * Deletes the account and everything of it, in one transaction (ADR-0036).
   * What it organizes goes as the plan says; the rows that would outlive the
   * user (ratings, reports, notifications it caused) are deleted first, the
   * rest goes with the user row by ON DELETE CASCADE: sessions, sign-in
   * accounts, memberships, seats, requests, friendships, blocks, the
   * subscription (no renewal is charged any more). The records of payments
   * stay, without a user.
   *
   * What the person organizes is read inside the transaction, which is
   * serializable, so what `decide` sees is what is deleted: a draft published
   * or a co-organizer who left in between cannot slip past it. Returns what
   * blocks the deletion, in which case nothing is deleted.
   *
   * A concurrent write (someone joins an event, the hourly job touches the
   * subscription) makes Postgres abort a serializable transaction; nothing was
   * deleted then, so it is run again a few times.
   */
  async deleteAccount(
    userId: string,
    decide: (facts: DeletionFacts) => DeletionDecision,
    now: Date = new Date(),
  ): Promise<DeletionBlocker[]> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.deleteAccountOnce(userId, decide, now);
      } catch (error) {
        const isConflict =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034';
        if (!isConflict || attempt >= DELETE_ATTEMPTS) throw error;
      }
    }
  }

  private async deleteAccountOnce(
    userId: string,
    decide: (facts: DeletionFacts) => DeletionDecision,
    now: Date,
  ): Promise<DeletionBlocker[]> {
    return this.prisma.$transaction(
      async (tx) => {
        const decision = decide({
          events: await this.organizedEvents(userId, tx),
          groups: await this.ownedGroups(userId, tx),
          openPayments: await this.openPayments(userId, now, tx),
        });
        if ('blockers' in decision) {
          if (decision.blockers.length > 0) return decision.blockers;
          return [];
        }
        // What is left of a checkout is abandoned (a fresh one would block):
        // cancelled, so a late signed result finds nothing to settle once the
        // payment has no user.
        await tx.payment.updateMany({
          where: { userId, status: 'PENDING' },
          data: { status: 'CANCELLED', decidedAt: now },
        });
        // The payments stay as accounting records; which card it was is
        // nobody's business any more (ADR-0058).
        await tx.payment.updateMany({
          where: { userId },
          data: { cardLast4: null },
        });
        await this.deleteWithPlan(tx, userId, decision.plan);
        return [];
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: DELETE_TIMEOUT_MS,
      },
    );
  }

  // What the person wrote or what carries their e-mail and no foreign key
  // would take away with them. Runs before their notifications are deleted:
  // those say which answers to requests were theirs.
  private async deleteWrittenWords(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    // With the recipients, reactions and polls of each.
    await tx.eventMessage.deleteMany({ where: { senderId: userId } });

    const own = { decidedById: userId };
    const erased = { decisionMessage: null };
    await tx.participationRequest.updateMany({ where: own, data: erased });
    await tx.membershipRequest.updateMany({ where: own, data: erased });

    // Decisions from before `decidedById`: their notifications say whose.
    const decisions = await tx.notification.findMany({
      where: { actorId: userId, type: 'REQUEST_DECIDED' },
      select: {
        recipientId: true,
        eventId: true,
        groupId: true,
        payload: true,
      },
    });
    for (const { recipientId, eventId, groupId, payload } of decisions) {
      const { message } = payload as { message?: string };
      if (!message) continue;
      const where = { userId: recipientId, decisionMessage: message };
      if (eventId) {
        await tx.participationRequest.updateMany({
          where: { ...where, eventId },
          data: { decisionMessage: null },
        });
      }
      if (groupId) {
        await tx.membershipRequest.updateMany({
          where: { ...where, groupId },
          data: { decisionMessage: null },
        });
      }
    }

    const { email } = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true },
    });
    // Invitations keep their address lower-cased (a CHECK constraint).
    await tx.groupInvitation.deleteMany({
      where: { email: email.toLowerCase() },
    });
    // Those of the account go with it by `recipientId`; an invitation sent
    // before the address had an account has none. Compared exactly: a case-insensitive
    // filter is ILIKE, where `_` of one address matches another one.
    await tx.emailDelivery.deleteMany({
      where: {
        recipientId: null,
        administratorId: null,
        toAddress: email.toLowerCase(),
      },
    });
    // BetterAuth's password reset tokens point at the user by value.
    await tx.verification.deleteMany({ where: { value: userId } });
  }

  private async deleteWithPlan(
    tx: Prisma.TransactionClient,
    userId: string,
    plan: DeletionPlan,
  ): Promise<void> {
    const deletedEventIds = plan.eventIdsToDelete;
    {
      // Restrict on both: a rating and a report would keep the user (and the
      // participations of a deleted event) alive.
      await tx.rating.deleteMany({
        where: {
          OR: [
            { authorId: userId },
            { ratedUserId: userId },
            { participantId: userId },
            { eventId: { in: deletedEventIds } },
          ],
        },
      });
      await tx.report.deleteMany({
        where: {
          OR: [
            { reporterId: userId },
            { targetUserId: userId },
            { targetEventId: { in: deletedEventIds } },
          ],
        },
      });
      await this.deleteWrittenWords(tx, userId);
      // ON DELETE SET NULL would leave the others a notification about
      // nobody; it goes instead.
      await tx.notification.deleteMany({ where: { actorId: userId } });

      for (const { eventId, newOrganizerId } of plan.eventHandovers) {
        await tx.event.update({
          where: { id: eventId },
          data: {
            organizerId: newOrganizerId,
            // The old organizer's phone or e-mail must not stay on the event
            // as the new organizer's; they add their own.
            contact: null,
            coOrganizers: { disconnect: { id: newOrganizerId } },
          },
        });
      }
      await tx.event.deleteMany({ where: { id: { in: deletedEventIds } } });

      // One OWNER per group (a partial unique index): the old owner's
      // membership goes before the new one is made owner.
      for (const { groupId, newOwnerId } of plan.groupHandovers) {
        await tx.groupMembership.deleteMany({ where: { groupId, userId } });
        await tx.groupMembership.update({
          where: { groupId_userId: { groupId, userId: newOwnerId } },
          data: { role: 'OWNER' },
        });
      }
      await tx.group.deleteMany({
        where: { id: { in: plan.groupIdsToDelete } },
      });

      await tx.user.delete({ where: { id: userId } });
    }
  }
}
