import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  RequestStatus,
} from '@/generated/prisma/client';
import {
  CancelEventData,
  CreateEventData,
  Event,
  EventAudience,
  EventChangeResult,
  EventDetail,
  EventFacts,
  EventSeatFacts,
  EventSeatsChangeResult,
  ExternalGroup,
  externalGroupsViolations,
  ExternalSpotsChange,
  HiddenEventAudience,
  INVOLVED_PARTICIPATION_STATUSES,
  MIN_STATS_PARTICIPANTS,
  occupancyOf,
  ParticipantEventInfo,
  promotesSubstitutes,
  SubstitutePromotion,
  UpdateEventData,
} from '@/modules/event/domain/event';
import {
  eventLimitViolations,
  EventOn,
} from '@/modules/event/domain/event-limit';
import { computeParticipantStats } from '@/modules/event/domain/participant-stats';
import { Injectable } from '@nestjs/common';
import { LIST_TAKEN_STATUSES } from './event-list.sql';
import {
  eventFactsSelect,
  externalGroupsSelect,
  holdersOf,
  include,
  mapEventFacts,
  mapLocation,
  mapPrismaEventToDomain,
  mapPrismaEventToListItem,
} from './event.mapper';

// What may be shown to someone, depending on who they are: never a
// draft or an event hidden by a moderator. Whether this person may see a
// group-only or a private one is the service's to decide (`canSeeEvent`).
const SHOWABLE_EVENT = {
  status: { not: 'DRAFT' },
  isHidden: false,
} as const satisfies Prisma.EventWhereInput;

// The free seats of the event locked by the caller, before it writes.
const freeSpotsOfLocked = async (
  tx: Prisma.TransactionClient,
  id: string,
  approvedCount: number,
): Promise<number> => {
  const event = await tx.event.findUniqueOrThrow({
    where: { id },
    select: {
      minParticipants: true,
      maxParticipants: true,
      externalOccupiedSpots: true,
    },
  });
  return occupancyOf({ ...event, approvedCount }).freeSpots;
};

// ADR-0039: whether the groups fit into the seats outside the app the
// event will have, checked under the caller's lock of the event. Groups that
// come with the change are the ones to check; without them, the event's own,
// which another organizer may have changed since the service read them.
const externalGroupsFit = async (
  tx: Prisma.TransactionClient,
  id: string,
  seats: number,
  groups: ExternalGroup[] | undefined,
): Promise<boolean> => {
  const checked =
    groups ??
    (await tx.eventExternalGroup.findMany({
      where: { eventId: id },
      select: { gender: true, age: true, count: true },
    }));
  return externalGroupsViolations(seats, checked).length === 0;
};

// Groups that come with a change replace the event's whole composition;
// none sent leaves it as it is.
const replaceExternalGroups = async (
  tx: Prisma.TransactionClient,
  id: string,
  groups: ExternalGroup[] | undefined,
): Promise<void> => {
  if (groups === undefined) return;
  await tx.eventExternalGroup.deleteMany({ where: { eventId: id } });
  if (groups.length === 0) return;
  await tx.eventExternalGroup.createMany({
    data: groups.map(({ gender, age, count }) => ({
      eventId: id,
      gender,
      age,
      count,
    })),
  });
};

type NewEventData = CreateEventData & {
  organizerId: string;
  publishedAt: Date;
  // The invite link of a private event; null for a public one.
  inviteToken: string | null;
};

const createEventRow = async (
  db: Pick<Prisma.TransactionClient, 'event'>,
  data: NewEventData,
): Promise<Event> => {
  const event = await db.event.create({
    data: {
      title: data.title,
      description: data.description,
      equipment: data.equipment ?? null,
      status: EventStatus.PUBLISHED,
      visibility: data.visibility,
      inviteToken: data.inviteToken,
      publishedAt: data.publishedAt,
      venueType: 'PLACE',
      isAddressPublic: data.isAddressPublic,
      approvalMode: data.approvalMode,
      allowsSubstitutes: data.allowsSubstitutes,
      maxSubstitutes: data.maxSubstitutes,
      startAt: data.startAt,
      endAt: data.endAt,
      minParticipants: data.minParticipants,
      maxParticipants: data.maxParticipants,
      externalOccupiedSpots: data.externalOccupiedSpots,
      externalGroups: {
        create: (data.externalGroups ?? []).map(({ gender, age, count }) => ({
          gender,
          age,
          count,
        })),
      },
      contributionAmount: data.contributionAmount ?? null,
      contributionNote: data.contributionNote ?? null,
      contact: data.contact ?? null,
      externalChatUrl: data.externalChatUrl ?? null,
      imageUrl: data.imageUrl ?? null,
      accessNote: data.accessNote ?? null,
      locationStreet: data.location.street,
      locationCity: data.location.city,
      locationPostalCode: data.location.postalCode,
      locationCountry: data.location.country,
      locationPlaceName: data.location.placeName ?? null,
      locationLatitude: data.location.latitude ?? null,
      locationLongitude: data.location.longitude ?? null,
      activity: { connect: { id: data.activityId } },
      organizer: { connect: { id: data.organizerId } },
    },
    include,
  });
  return mapPrismaEventToDomain(event);
};

// ADR-0055: what counts to the limit of events without premium.
const eventsOnOf = (
  organizerId: string,
  now: Date,
): Prisma.EventWhereInput => ({
  organizerId,
  status: EventStatus.PUBLISHED,
  endAt: { gt: now },
});

@Injectable()
export class EventRepository {
  constructor(private readonly prisma: PrismaService) {}

  // There are no drafts: an event is created published, in one write. With a
  // `limit`, null when the organizer already has that many events on. They are
  // counted under a lock of the user, so two events published at once cannot
  // both slip under it.
  async createPublishedEvent(
    data: NewEventData,
    limit: number | null,
  ): Promise<Event | null> {
    if (limit === null) return createEventRow(this.prisma, data);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${data.organizerId} FOR UPDATE`;
      const count = await tx.event.count({
        where: eventsOnOf(data.organizerId, data.publishedAt),
      });
      return eventLimitViolations(count, limit).length > 0
        ? null
        : createEventRow(tx, data);
    });
  }

  // The events that make up the limit of `createPublishedEvent`, soonest first.
  async listEventsOn(organizerId: string, now: Date): Promise<EventOn[]> {
    return this.prisma.event.findMany({
      where: eventsOnOf(organizerId, now),
      select: { id: true, title: true, startAt: true },
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
    });
  }

  // How many there are of them.
  async countEventsOn(organizerId: string, now: Date): Promise<number> {
    return this.prisma.event.count({ where: eventsOnOf(organizerId, now) });
  }

  // The service checked the rules on a copy it read earlier, so the write
  // repeats them: it only matches an event that is still editable, and the
  // seats taken are counted in the same transaction. The location is
  // all-or-nothing and is sent whole (none for an online event); optional
  // texts the client left out are cleared.
  async updateEvent(
    id: string,
    data: UpdateEventData,
    now: Date,
  ): Promise<EventSeatsChangeResult> {
    return this.prisma.$transaction(async (tx) => {
      // Lock first, as createApproved does, so a request cannot be approved
      // between counting the seats and writing the new maximum.
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${id} FOR UPDATE`;
      const approved = await tx.participation.count({
        where: { eventId: id, status: ParticipationStatus.APPROVED },
      });
      const freeSpotsBefore = await freeSpotsOfLocked(tx, id, approved);
      if (data.maxParticipants < data.externalOccupiedSpots + approved) {
        return { ok: false, violation: 'MAX_BELOW_OCCUPIED' } as const;
      }
      if (
        !(await externalGroupsFit(
          tx,
          id,
          data.externalOccupiedSpots,
          data.externalGroups,
        ))
      ) {
        return {
          ok: false,
          violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
        } as const;
      }
      const { count } = await tx.event.updateMany({
        where: {
          id,
          status: { in: [EventStatus.DRAFT, EventStatus.PUBLISHED] },
          startAt: { gt: now },
        },
        data: {
          title: data.title,
          description: data.description,
          equipment: data.equipment ?? null,
          venueType: data.venueType,
          isAddressPublic: data.isAddressPublic,
          approvalMode: data.approvalMode,
          allowsSubstitutes: data.allowsSubstitutes,
          maxSubstitutes: data.maxSubstitutes,
          startAt: data.startAt,
          endAt: data.endAt,
          minParticipants: data.minParticipants,
          maxParticipants: data.maxParticipants,
          externalOccupiedSpots: data.externalOccupiedSpots,
          contributionAmount: data.contributionAmount ?? null,
          contributionNote: data.contributionNote ?? null,
          contact: data.contact ?? null,
          externalChatUrl: data.externalChatUrl ?? null,
          // Left out: the event keeps its photo; null takes it away.
          imageUrl: data.imageUrl,
          accessNote: data.accessNote ?? null,
          locationStreet: data.location?.street ?? null,
          locationCity: data.location?.city ?? null,
          locationPostalCode: data.location?.postalCode ?? null,
          locationCountry: data.location?.country ?? null,
          locationPlaceName: data.location?.placeName ?? null,
          locationLatitude: data.location?.latitude ?? null,
          locationLongitude: data.location?.longitude ?? null,
          activityId: data.activityId,
        },
      });
      if (count === 0) {
        return { ok: false, violation: 'EVENT_NOT_CHANGEABLE' } as const;
      }
      await replaceExternalGroups(tx, id, data.externalGroups);
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return {
        ok: true,
        event: mapPrismaEventToDomain(event),
        freeSpotsBefore,
      } as const;
    });
  }

  // The seats taken outside the app, under the same lock as an edit
  // and an approval, so the seats are counted and written in one go,
  // with the groups, when they come along. Groups sent without a number are
  // checked against the seats the event has now, under the lock, and the
  // seats stay as they are: a number changed meanwhile is never undone.
  async updateExternalOccupiedSpots(
    id: string,
    change: ExternalSpotsChange,
    now: Date,
  ): Promise<EventSeatsChangeResult> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${id} FOR UPDATE`;
      const approved = await tx.participation.count({
        where: { eventId: id, status: ParticipationStatus.APPROVED },
      });
      const freeSpotsBefore = await freeSpotsOfLocked(tx, id, approved);
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        select: { maxParticipants: true, externalOccupiedSpots: true },
      });
      const externalOccupiedSpots =
        change.externalOccupiedSpots ?? event.externalOccupiedSpots;
      if (
        change.externalOccupiedSpots !== undefined &&
        event.maxParticipants < externalOccupiedSpots + approved
      ) {
        return { ok: false, violation: 'MAX_BELOW_OCCUPIED' } as const;
      }
      if (
        !(await externalGroupsFit(
          tx,
          id,
          externalOccupiedSpots,
          change.externalGroups,
        ))
      ) {
        return {
          ok: false,
          violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
        } as const;
      }
      const { count } = await tx.event.updateMany({
        where: {
          id,
          status: { in: [EventStatus.DRAFT, EventStatus.PUBLISHED] },
          startAt: { gt: now },
        },
        data: { externalOccupiedSpots },
      });
      if (count === 0) {
        return { ok: false, violation: 'EVENT_NOT_CHANGEABLE' } as const;
      }
      await replaceExternalGroups(tx, id, change.externalGroups);
      const updated = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return {
        ok: true,
        event: mapPrismaEventToDomain(updated),
        freeSpotsBefore,
      } as const;
    });
  }

  // Matches only a published event that has not started, so two cancels in a
  // row cannot overwrite the first reason.
  async cancelEvent(
    id: string,
    data: CancelEventData,
    now: Date,
  ): Promise<EventChangeResult> {
    return this.prisma.$transaction(async (tx) => {
      // Same lock as createApproved and updateEvent: a seat is approved
      // either before the cancellation or after it, never in between.
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${id} FOR UPDATE`;
      const { count } = await tx.event.updateMany({
        where: { id, status: EventStatus.PUBLISHED, startAt: { gt: now } },
        data: {
          status: EventStatus.CANCELLED,
          cancelledAt: now,
          cancellationNote: data.cancellationNote ?? null,
          cancellationReasonId: data.cancellationReasonId,
        },
      });
      if (count === 0) {
        return { ok: false, violation: 'EVENT_NOT_CANCELLABLE' } as const;
      }
      const event = await tx.event.findUniqueOrThrow({
        where: { id },
        include,
      });
      return { ok: true, event: mapPrismaEventToDomain(event) } as const;
    });
  }

  // Who an edit or a cancellation concerns. The waiting requests are
  // the request module's rows; reading their ids here spares the event module
  // a dependency on it, which would run in a circle (ADR-0015).
  async getEventAudience(eventId: string): Promise<EventAudience> {
    const [participations, requests] = await Promise.all([
      this.prisma.participation.findMany({
        where: {
          eventId,
          status: {
            in: [ParticipationStatus.APPROVED, ParticipationStatus.WAITLISTED],
          },
        },
        select: { userId: true, status: true },
      }),
      this.prisma.participationRequest.findMany({
        where: { eventId, status: RequestStatus.PENDING },
        select: { userId: true },
      }),
    ]);
    const holdersOf = (status: ParticipationStatus): string[] =>
      participations
        .filter((row) => row.status === status)
        .map((row) => row.userId);
    return {
      participantIds: holdersOf(ParticipationStatus.APPROVED),
      applicantIds: requests.map((row) => row.userId),
      waitlistedIds: holdersOf(ParticipationStatus.WAITLISTED),
    };
  }

  // Who hiding the event concerns, the organizers too.
  async getHiddenEventAudience(eventId: string): Promise<HiddenEventAudience> {
    const [audience, event] = await Promise.all([
      this.getEventAudience(eventId),
      this.prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { organizerId: true, coOrganizers: { select: { id: true } } },
      }),
    ]);
    return {
      ...audience,
      organizerIds: [
        event.organizerId,
        ...event.coOrganizers.map((coOrganizer) => coOrganizer.id),
      ],
    };
  }

  // Who watches the event for a free seat and could still ask for it:
  // no seat, and no request waiting or rejected (ADR-0013: a rejection is
  // final). Asking switches the watching off already; this is the safety net.
  // The rows are the "Zajímá mě" list's (ADR-0030); reading their ids here
  // spares the event module a dependency on that module, which depends on this
  // one. Who of them may still see the event is the service's to decide.
  async getFreeSpotWatcherIds(eventId: string): Promise<string[]> {
    const rows = await this.prisma.eventInterest.findMany({
      where: {
        eventId,
        watchesFreeSpot: true,
        user: {
          participations: {
            none: { eventId, status: ParticipationStatus.APPROVED },
          },
          participationRequests: {
            none: {
              eventId,
              status: { in: [RequestStatus.PENDING, RequestStatus.REJECTED] },
            },
          },
        },
      },
      select: { userId: true },
    });
    return rows.map((row) => row.userId);
  }

  // ADR-0051: the free seats of the event go to its first substitutes, in
  // their order, under the same lock as every other change of the seats. Only
  // while the substitutes may move up (`promotesSubstitutes`); otherwise
  // nobody does and the seats stay free.
  async promoteSubstitutes(
    eventId: string,
    now: Date,
  ): Promise<SubstitutePromotion> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${eventId} FOR UPDATE`;
      const event = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { status: true, isHidden: true, startAt: true },
      });
      const approved = await tx.participation.count({
        where: { eventId, status: ParticipationStatus.APPROVED },
      });
      const freeSpots = await freeSpotsOfLocked(tx, eventId, approved);
      if (freeSpots <= 0 || !promotesSubstitutes(event, now)) {
        return { promotedIds: [], freeSpots };
      }
      const promoted = await tx.participation.findMany({
        where: { eventId, status: ParticipationStatus.WAITLISTED },
        orderBy: [
          { waitlistPosition: 'asc' },
          { createdAt: 'asc' },
          { id: 'asc' },
        ],
        take: freeSpots,
        select: { id: true, userId: true },
      });
      if (promoted.length === 0) return { promotedIds: [], freeSpots };
      await tx.participation.updateMany({
        where: {
          id: { in: promoted.map((row) => row.id) },
          status: ParticipationStatus.WAITLISTED,
        },
        data: {
          status: ParticipationStatus.APPROVED,
          waitlistPosition: null,
          offerExpiresAt: null,
        },
      });
      const promotedIds = promoted.map((row) => row.userId);
      // The "Zajímá mě" rows (ADR-0030): someone with a seat watches for
      // none, as taking a seat in the request module clears it too.
      await tx.eventInterest.updateMany({
        where: { eventId, userId: { in: promotedIds }, watchesFreeSpot: true },
        data: { watchesFreeSpot: false },
      });
      return { promotedIds, freeSpots: freeSpots - promoted.length };
    });
  }

  async getEventById(id: string): Promise<Event | null> {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include,
    });
    return event ? mapPrismaEventToDomain(event) : null;
  }

  // The detail, whoever may see it (the service checks who asks), and an
  // event that was cancelled or is over stays reachable, so a shared link
  // still explains what happened.
  async getShowableEventById(id: string): Promise<EventDetail | null> {
    return this.getDetailWhere({ id, ...SHOWABLE_EVENT });
  }

  // ADR-0022: the same detail of an event an administrator hid, with the
  // reason. Only for its organizers; the service checks who asks.
  async getHiddenEventDetail(id: string): Promise<EventDetail | null> {
    return this.getDetailWhere({
      id,
      ...SHOWABLE_EVENT,
      isHidden: true,
    });
  }

  private async getDetailWhere(
    where: Prisma.EventWhereInput,
  ): Promise<EventDetail | null> {
    const event = await this.prisma.event.findFirst({
      where,
      include: {
        activity: true,
        level: true,
        cancellationReason: true,
        organizer: { select: { id: true, name: true } },
        group: {
          select: { id: true, name: true, visibility: true, status: true },
        },
        topping: { select: { createdAt: true } },
        participations: {
          where: { status: { in: LIST_TAKEN_STATUSES } },
          select: { user: { select: { birthYear: true, gender: true } } },
        },
        externalGroups: externalGroupsSelect,
        promotion: { select: { id: true } },
      },
    });
    if (!event) return null;

    const participants = event.participations.map(({ user }) => user);
    const substituteCount = await this.prisma.participation.count({
      where: { eventId: event.id, status: ParticipationStatus.WAITLISTED },
    });
    const listItem = mapPrismaEventToListItem({
      ...event,
      _count: { participations: participants.length },
    });

    return {
      ...listItem,
      description: event.description,
      equipment: event.equipment,
      contributionNote: event.contributionNote,
      status: event.status as EventDetail['status'],
      approvalMode: event.approvalMode,
      allowsSubstitutes: event.allowsSubstitutes,
      maxSubstitutes: event.maxSubstitutes,
      substituteCount,
      organizerId: event.organizer.id,
      cancellationReason: event.cancellationReason?.name ?? null,
      cancellationNote: event.cancellationNote,
      visibility: event.visibility,
      stats: computeParticipantStats(
        participants,
        event.externalGroups,
        event.startAt,
        listItem.takenCount,
      ),
      // Who asks is the service's to know (`statsViewOf`).
      statsAccess: 'NOT_OFFERED',
      statsMinParticipants: MIN_STATS_PARTICIPANTS,
      hiddenReason: event.isHidden ? event.hiddenReason : null,
      rating: await this.getPublicRatingScore(event.id),
      // The exact address only when the organizer made it public.
      location: event.isAddressPublic ? mapLocation(event) : null,
    };
  }

  // ADR-0027: the event's score from the view `event_rating_score`,
  // which counts only revealed ratings. Others see it from three ratings on
  // (`publicAverage`); below that neither number, so none cannot be told from
  // two.
  private async getPublicRatingScore(
    eventId: string,
  ): Promise<EventDetail['rating']> {
    const rows = await this.prisma.$queryRaw<
      { count: number; publicAverage: number | null }[]
    >`
      SELECT "count", "publicAverage"
      FROM "event_rating_score"
      WHERE "eventId" = ${eventId}`;
    const row = rows[0];
    return row?.publicAverage != null
      ? { count: row.count, average: row.publicAverage }
      : { count: null, average: null };
  }

  // What the organizers and approved participants see on top of the
  // public detail. The caller has already checked who is asking.
  async getParticipantInfo(id: string): Promise<ParticipantEventInfo | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, ...SHOWABLE_EVENT },
      include: { organizer: { select: { name: true } } },
    });
    if (!event) return null;
    return {
      venueType: event.venueType,
      location: mapLocation(event),
      organizerName: event.organizer.name,
      contact: event.contact,
      externalChatUrl: event.externalChatUrl,
      accessNote: event.accessNote,
    };
  }

  // The same events as the detail, seen by one person.
  async getShowableEventSeatFacts(
    id: string,
    userId: string,
  ): Promise<EventSeatFacts | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, ...SHOWABLE_EVENT },
      select: eventFactsSelect,
    });
    if (!event) return null;
    return {
      ...mapEventFacts(event),
      hasSeat: holdersOf(event, ParticipationStatus.APPROVED).includes(userId),
      isSubstitute: holdersOf(event, ParticipationStatus.WAITLISTED).includes(
        userId,
      ),
    };
  }

  // ADR-0035: a new invite link (the old one stops working), or null to
  // turn it off. Matches only a private event that is not over, and says
  // whether it did.
  async setInviteToken(
    id: string,
    inviteToken: string | null,
    now: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.event.updateMany({
      where: { id, visibility: 'PRIVATE', endAt: { gt: now } },
      data: { inviteToken },
    });
    return count > 0;
  }

  // Whether someone holds or awaits a seat on the event, so a
  // group-only one stays visible to them after they leave the group.
  async isInvolvedIn(eventId: string, userId: string): Promise<boolean> {
    const [participations, requests] = await Promise.all([
      this.prisma.participation.count({
        where: {
          eventId,
          userId,
          status: { in: [...INVOLVED_PARTICIPATION_STATUSES] },
        },
      }),
      this.prisma.participationRequest.count({
        where: { eventId, userId, status: RequestStatus.PENDING },
      }),
    ]);
    return participations + requests > 0;
  }

  // Whether someone has a seat on the event, or had one when it is over: the
  // people who see its participants by name.
  async isParticipantOf(eventId: string, userId: string): Promise<boolean> {
    const count = await this.prisma.participation.count({
      where: { eventId, userId, status: { in: LIST_TAKEN_STATUSES } },
    });
    return count > 0;
  }

  // Any event, public or not, for its organizers' own tools. Who may
  // see it is the service's to decide (`isOrganizerOf`): the organizer runs a
  // hidden or private event as well.
  async getEventFacts(id: string): Promise<EventFacts | null> {
    const event = await this.prisma.event.findUnique({
      where: { id },
      select: eventFactsSelect,
    });
    return event ? mapEventFacts(event) : null;
  }
}
