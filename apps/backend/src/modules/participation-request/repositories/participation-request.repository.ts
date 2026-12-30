import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  ParticipationRequest as PrismaParticipationRequest,
  RequestStatus,
} from '@/generated/prisma/client';
import {
  EventFilter,
  NO_EVENT_FILTER,
  occupancyOf,
  Page,
  SpotChange,
} from '@/modules/event/domain/event';
import {
  aheadFirstOrder,
  allOf,
  eventFilterConditions,
  visibleTo,
} from '@/modules/event/repositories/event-list.sql';
import {
  ApplicantProfile,
  ApplicationFactsPage,
  CancelRuleViolation,
  DecidedRequestPage,
  DecidedStatus,
  DecisionRuleViolation,
  EventApplicationFacts,
  EventStateViolation,
  eventStateViolation,
  JoinOutcome,
  joinOutcomeOf,
  JoinRuleViolation,
  LeaveSubstitutesViolation,
  ParticipantRecordPage,
  ParticipationRequest,
  PendingRequestPage,
  ReorderSubstitutesViolation,
  SeatStatus,
} from '@/modules/participation-request/domain/participation-request';
import { Injectable } from '@nestjs/common';

// The states of a roster row the person's own seat panel tells apart.
const seatStatusOf = (
  status: ParticipationStatus | undefined,
): SeatStatus | null =>
  status === ParticipationStatus.APPROVED ||
  status === ParticipationStatus.WAITLISTED ||
  status === ParticipationStatus.CANCELLED
    ? status
    : null;

const mapToDomain = (
  request: PrismaParticipationRequest,
): ParticipationRequest => ({
  id: request.id,
  eventId: request.eventId,
  userId: request.userId,
  status: request.status,
  message: request.message,
  requestedAt: request.requestedAt,
  decidedAt: request.decidedAt,
  decisionMessage: request.decisionMessage,
});

// All the organizer may see of the person asking; the rest of the row stays
// here.
const applicantSelect = {
  name: true,
  image: true,
  bio: true,
  emailVerified: true,
} as const satisfies Prisma.UserSelect;

const mapApplicant = (user: {
  name: string;
  image: string | null;
  bio: string | null;
  emailVerified: boolean;
}): ApplicantProfile => ({
  name: user.name,
  image: user.image,
  bio: user.bio,
  hasVerifiedEmail: user.emailVerified,
});

// The event row is locked first, so two people taking the last seat at the
// same moment queue up and the second one finds it gone, which the service's
// read before the write cannot settle.
const lockEvent = (
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<unknown> =>
  tx.$queryRaw`SELECT "id" FROM "event" WHERE "id" = ${eventId} FOR UPDATE`;

// Why the locked event takes no new people at `at`, or null while it is open.
// The service read the event before the lock; it may have been cancelled or
// started since.
const eventClosed = async (
  tx: Prisma.TransactionClient,
  eventId: string,
  at: Date,
): Promise<EventStateViolation | null> => {
  const event = await tx.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { status: true, startAt: true, endAt: true },
  });
  return eventStateViolation(event, at);
};

// The seats of the event as they are now in the transaction: the free ones,
// and the substitutes waiting for them (ADR-0051).
const seatsOf = async (
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<{
  freeSpots: number;
  allowsSubstitutes: boolean;
  maxSubstitutes: number | null;
  substituteCount: number;
}> => {
  const event = await tx.event.findUniqueOrThrow({
    where: { id: eventId },
    select: {
      minParticipants: true,
      maxParticipants: true,
      externalOccupiedSpots: true,
      allowsSubstitutes: true,
      maxSubstitutes: true,
    },
  });
  const counts = await tx.participation.groupBy({
    by: ['status'],
    where: {
      eventId,
      status: {
        in: [ParticipationStatus.APPROVED, ParticipationStatus.WAITLISTED],
      },
    },
    _count: { _all: true },
  });
  const countOf = (status: ParticipationStatus): number =>
    counts.find((row) => row.status === status)?._count._all ?? 0;
  return {
    freeSpots: occupancyOf({
      minParticipants: event.minParticipants,
      maxParticipants: event.maxParticipants,
      externalOccupiedSpots: event.externalOccupiedSpots,
      approvedCount: countOf(ParticipationStatus.APPROVED),
    }).freeSpots,
    allowsSubstitutes: event.allowsSubstitutes,
    maxSubstitutes: event.maxSubstitutes,
    substituteCount: countOf(ParticipationStatus.WAITLISTED),
  };
};

const freeSpotsOf = async (
  tx: Prisma.TransactionClient,
  eventId: string,
): Promise<number> => (await seatsOf(tx, eventId)).freeSpots;

// What the person gets on the locked event: a seat, a place among the
// substitutes, or why neither.
const joinOutcomeIn = async (
  tx: Prisma.TransactionClient,
  eventId: string,
  userId: string,
): Promise<JoinOutcome | 'HAS_SEAT' | 'IS_SUBSTITUTE'> => {
  const seat = await tx.participation.findUnique({
    where: { eventId_userId: { eventId, userId } },
    select: { status: true },
  });
  if (seat?.status === ParticipationStatus.APPROVED) return 'HAS_SEAT';
  if (seat?.status === ParticipationStatus.WAITLISTED) return 'IS_SUBSTITUTE';
  return joinOutcomeOf(await seatsOf(tx, eventId));
};

// What a join did: a seat, or a place among the substitutes.
export type Joined = {
  request: ParticipationRequest;
  joined: Extract<JoinOutcome, 'SEAT' | 'SUBSTITUTE'>;
};

// Whoever asks to join or gets a seat stops watching the event for a
// free seat, in the same transaction: the notification is for someone who
// could still ask. The flag is a column of the "Zajímá mě" row (ADR-0030);
// clearing it here spares this module a dependency on that one, which depends
// on this one. The event stays on the list.
const stopWatching = async (
  tx: Prisma.TransactionClient,
  eventId: string,
  userId: string,
): Promise<void> => {
  await tx.eventInterest.updateMany({
    where: { eventId, userId, watchesFreeSpot: true },
    data: { watchesFreeSpot: false },
  });
};

// The roster holds a person once: an earlier row of theirs (waitlisted,
// invited, cancelled) becomes the seat. What a cancellation left goes with it:
// a new seat starts without the old message (ADR-0017), and the
// watching for a free seat stops.
const takeSeat = async (
  tx: Prisma.TransactionClient,
  eventId: string,
  userId: string,
): Promise<void> => {
  await tx.participation.upsert({
    where: { eventId_userId: { eventId, userId } },
    create: { eventId, userId, status: ParticipationStatus.APPROVED },
    update: {
      status: ParticipationStatus.APPROVED,
      waitlistPosition: null,
      offerExpiresAt: null,
      cancelledAt: null,
      cancellationMessage: null,
    },
  });
  await stopWatching(tx, eventId, userId);
};

// ADR-0051: the person waits as the last of the substitutes. The roster
// holds them once, so an earlier row of theirs (a cancelled seat) becomes the
// place, without what the cancellation left, like a seat taken again.
const joinSubstitutes = async (
  tx: Prisma.TransactionClient,
  eventId: string,
  userId: string,
): Promise<void> => {
  const last = await tx.participation.aggregate({
    where: { eventId, status: ParticipationStatus.WAITLISTED },
    _max: { waitlistPosition: true },
  });
  const waitlistPosition = (last._max.waitlistPosition ?? 0) + 1;
  await tx.participation.upsert({
    where: { eventId_userId: { eventId, userId } },
    create: {
      eventId,
      userId,
      status: ParticipationStatus.WAITLISTED,
      waitlistPosition,
    },
    update: {
      status: ParticipationStatus.WAITLISTED,
      waitlistPosition,
      offerExpiresAt: null,
      cancelledAt: null,
      cancellationMessage: null,
    },
  });
  // They get the next free seat without asking: nothing left to watch for.
  await stopWatching(tx, eventId, userId);
};

// Takes the seat or the place the outcome says.
const join = (
  tx: Prisma.TransactionClient,
  eventId: string,
  userId: string,
  outcome: Joined['joined'],
): Promise<void> =>
  outcome === 'SEAT'
    ? takeSeat(tx, eventId, userId)
    : joinSubstitutes(tx, eventId, userId);

// The substitutes of the event in their order: by the place, then who came
// first (positions written before a reorder may repeat after people left).
const substituteOrder = [
  { waitlistPosition: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' },
] as const satisfies Prisma.ParticipationOrderByWithRelationInput[];

// ADR-0022: the organizer who asks does not see people blocked from
// them on the event's lists.
const notAmong = (hiddenUserIds: string[]): { userId?: { notIn: string[] } } =>
  hiddenUserIds.length > 0 ? { userId: { notIn: hiddenUserIds } } : {};

@Injectable()
export class ParticipationRequestRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Every request the person ever made on the event, newest first.
  async getRequestsOf(
    eventId: string,
    userId: string,
  ): Promise<ParticipationRequest[]> {
    const requests = await this.prisma.participationRequest.findMany({
      where: { eventId, userId },
      orderBy: { requestedAt: 'desc' },
    });
    return requests.map(mapToDomain);
  }

  // One page of the events a person has applied to, narrowed by
  // the filter, with their own seat and requests on each. Hidden, non-public
  // and draft events are left out, as everywhere a person reaches an event.
  //
  // Waiting and approved applications to events that are still on come first,
  // soonest first; everything else (over, rejected, signed off, called off)
  // follows, latest first. Which is which mirrors `applicationStatusOf`: on a
  // published event, a seat or a waiting request makes it APPROVED or PENDING.
  // A group-only or a private event only while the person may see it
  // (`visibleTo`): a withdrawn or rejected one is gone with the access.
  // The database sorts, so offset paging stays stable across pages.
  async getApplicationFacts(
    userId: string,
    now: Date,
    { limit, offset }: Page,
    filter: EventFilter = NO_EVENT_FILTER,
  ): Promise<ApplicationFactsPage> {
    const ownRequest = (status?: RequestStatus): Prisma.Sql =>
      Prisma.sql`EXISTS (SELECT 1 FROM "participation_request" r
        WHERE r."eventId" = e."id" AND r."userId" = ${userId}
        ${status ? Prisma.sql`AND r."status"::text = ${status}` : Prisma.empty})`;
    const ownSeat = (statuses: ParticipationStatus[]): Prisma.Sql =>
      Prisma.sql`EXISTS (SELECT 1 FROM "participation" p
        WHERE p."eventId" = e."id" AND p."userId" = ${userId}
        AND p."status"::text IN (${Prisma.join(statuses)}))`;
    const storySeats = [
      ParticipationStatus.APPROVED,
      ParticipationStatus.WAITLISTED,
      ParticipationStatus.CANCELLED,
    ];
    const where = allOf([
      Prisma.sql`e."status" IN ('PUBLISHED', 'CANCELLED', 'FINISHED')`,
      visibleTo(userId),
      Prisma.sql`NOT e."isHidden"`,
      Prisma.sql`(${ownRequest()} OR ${ownSeat(storySeats)})`,
      ...eventFilterConditions(filter),
    ]);
    // An approved request without a seat row counts as the seat (ADR-0003).
    const isAhead = Prisma.sql`(e."status" = 'PUBLISHED' AND e."endAt" >= ${now} AND (
      ${ownSeat([ParticipationStatus.APPROVED, ParticipationStatus.WAITLISTED])}
      OR ${ownRequest(RequestStatus.PENDING)}
      OR (${ownRequest(RequestStatus.APPROVED)} AND NOT ${ownSeat(storySeats)})))`;
    const [pageRows, totalRows] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT e."id" FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}
        ORDER BY ${aheadFirstOrder(isAhead)}
        LIMIT ${limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS "total" FROM "event" e
        JOIN "activity" a ON a."id" = e."activityId"
        WHERE ${where}`,
    ]);
    return {
      items: await this.getApplicationFactsOf(
        userId,
        pageRows.map((row) => row.id),
      ),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }

  // The person's own seat and requests on each of the given events, in the
  // order given; an event that is gone is left out. One they never applied to
  // comes back with no seat and no requests. Which events the person may see
  // is the caller's to decide: the page above, or the "Zajímá mě" list, which
  // shows the same status next to a saved event.
  async getApplicationFactsOf(
    userId: string,
    eventIds: readonly string[],
  ): Promise<EventApplicationFacts[]> {
    if (eventIds.length === 0) return [];
    const events = await this.prisma.event.findMany({
      where: { id: { in: [...eventIds] } },
      select: {
        id: true,
        status: true,
        participations: { where: { userId }, select: { status: true } },
        participationRequests: {
          where: { userId },
          select: { status: true },
        },
      },
    });
    const byId = new Map(events.map((event) => [event.id, event]));
    return eventIds.flatMap((id) => {
      const event = byId.get(id);
      if (!event) return [];
      const seat = event.participations[0]?.status;
      return [
        {
          eventId: event.id,
          // A finished event was on offer like a published one; that it is
          // over only decides its place in the list.
          eventStatus:
            event.status === EventStatus.CANCELLED ? 'CANCELLED' : 'PUBLISHED',
          seat: seatStatusOf(seat),
          requests: event.participationRequests.map(
            (request) => request.status,
          ),
        },
      ];
    });
  }

  async getRequest(
    eventId: string,
    requestId: string,
  ): Promise<ParticipationRequest | null> {
    const request = await this.prisma.participationRequest.findFirst({
      where: { id: requestId, eventId },
    });
    return request ? mapToDomain(request) : null;
  }

  // The person's seat on the event, or null when they never had one. Other
  // states (invited) have no feature behind them yet.
  async getSeatStatus(
    eventId: string,
    userId: string,
  ): Promise<SeatStatus | null> {
    const seat = await this.prisma.participation.findUnique({
      where: { eventId_userId: { eventId, userId } },
      select: { status: true },
    });
    return seatStatusOf(seat?.status);
  }

  // ADR-0051: the person's place among the substitutes of the event,
  // from 1, or null when they are none. Counted, not read: the stored places
  // may have gaps where people left or got a seat.
  async getSubstitutePosition(
    eventId: string,
    userId: string,
  ): Promise<number | null> {
    const ids = await this.substituteIdsInOrder(this.prisma, eventId);
    const index = ids.findIndex((row) => row.userId === userId);
    return index === -1 ? null : index + 1;
  }

  private substituteIdsInOrder(
    client: Prisma.TransactionClient,
    eventId: string,
  ): Promise<
    { id: string; userId: string; waitlistPosition: number | null }[]
  > {
    return client.participation.findMany({
      where: { eventId, status: ParticipationStatus.WAITLISTED },
      orderBy: substituteOrder,
      select: { id: true, userId: true, waitlistPosition: true },
    });
  }

  /** ADR-0056: what the organizers marked on this person's approved seat. */
  async getAttendance(
    eventId: string,
    userId: string,
  ): Promise<boolean | null> {
    const seat = await this.prisma.participation.findUnique({
      where: { eventId_userId: { eventId, userId } },
      select: { status: true, attended: true },
    });
    return seat?.status === ParticipationStatus.APPROVED ? seat.attended : null;
  }

  /**
   * Marks an approved seat; false when the event has no such seat among those
   * the organizer sees. Raw SQL so `updatedAt` stays: it says since when the
   * person has the seat, and orders the list.
   */
  async setAttendance(
    eventId: string,
    participationId: string,
    attended: boolean | null,
    hiddenUserIds: string[],
  ): Promise<boolean> {
    const changed = await this.prisma.$executeRaw`
      UPDATE "participation" SET "attended" = ${attended}
      WHERE "id" = ${participationId}
        AND "eventId" = ${eventId}
        AND "status" = 'APPROVED'
        AND NOT ("userId" = ANY(${hiddenUserIds}::text[]))`;
    return changed > 0;
  }

  async getApplicantProfile(userId: string): Promise<ApplicantProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: applicantSelect,
    });
    return mapApplicant(user);
  }

  // The requests waiting on the event, oldest first. Who asked first
  // is decided first, and the order stays put while the organizer pages on.
  async getPendingRequests(
    eventId: string,
    page: Page,
    hiddenUserIds: string[] = [],
  ): Promise<PendingRequestPage> {
    const where = {
      eventId,
      status: RequestStatus.PENDING,
      ...notAmong(hiddenUserIds),
    };
    const [requests, total] = await this.prisma.$transaction([
      this.prisma.participationRequest.findMany({
        where,
        orderBy: [{ requestedAt: 'asc' }, { id: 'asc' }],
        skip: page.offset,
        take: page.limit,
        include: { user: { select: applicantSelect } },
      }),
      this.prisma.participationRequest.count({ where }),
    ]);
    return {
      items: requests.map(({ user, ...request }) => ({
        ...mapToDomain(request),
        applicant: mapApplicant(user),
      })),
      total,
    };
  }

  // The requests that ended without a seat, the latest change first.
  async getDecidedRequests(
    eventId: string,
    status: DecidedStatus,
    page: Page,
    hiddenUserIds: string[] = [],
  ): Promise<DecidedRequestPage> {
    if (status === 'REJECTED') {
      return this.getRejected(eventId, page, hiddenUserIds);
    }
    return this.getWithdrawn(eventId, page, hiddenUserIds);
  }

  // One state of the participants tab, the latest change first.
  async getParticipants(
    eventId: string,
    status: SeatStatus,
    page: Page,
    hiddenUserIds: string[] = [],
  ): Promise<ParticipantRecordPage> {
    if (status === 'APPROVED') {
      return this.getSeats(eventId, page, hiddenUserIds);
    }
    if (status === 'WAITLISTED') {
      return this.getSubstitutes(eventId, page, hiddenUserIds);
    }
    return this.getCancelledSeats(eventId, page, hiddenUserIds);
  }

  // Everyone with a seat, so the list adds up to the approved count: a seat
  // added without a request (the demo data) is listed too, without a message.
  private async getSeats(
    eventId: string,
    page: Page,
    hiddenUserIds: string[],
  ): Promise<ParticipantRecordPage> {
    const where = {
      eventId,
      status: ParticipationStatus.APPROVED,
      ...notAmong(hiddenUserIds),
    };
    const [seats, total] = await this.prisma.$transaction([
      this.prisma.participation.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        select: {
          id: true,
          userId: true,
          updatedAt: true,
          attended: true,
          user: { select: applicantSelect },
        },
      }),
      this.prisma.participation.count({ where }),
    ]);
    const requests = await this.prisma.participationRequest.findMany({
      where: {
        eventId,
        status: RequestStatus.APPROVED,
        userId: { in: seats.map((seat) => seat.userId) },
      },
      orderBy: { decidedAt: 'desc' },
      select: { userId: true, message: true },
    });
    const messages = new Map<string, string | null>();
    for (const request of requests) {
      if (!messages.has(request.userId)) {
        messages.set(request.userId, request.message);
      }
    }
    return {
      items: seats.map((seat) => ({
        id: seat.id,
        status: 'APPROVED',
        userId: seat.userId,
        message: messages.get(seat.userId) ?? null,
        changedAt: seat.updatedAt,
        substitutePosition: null,
        asksAgain: false,
        attended: seat.attended,
        person: mapApplicant(seat.user),
      })),
      total,
    };
  }

  // ADR-0051: the substitutes in their order, each with their place
  // among all of them (also the ones hidden from the organizer who asks), so
  // the place is the one the substitute sees and a move names it.
  private async getSubstitutes(
    eventId: string,
    page: Page,
    hiddenUserIds: string[],
  ): Promise<ParticipantRecordPage> {
    const where = {
      eventId,
      status: ParticipationStatus.WAITLISTED,
      ...notAmong(hiddenUserIds),
    };
    const [substitutes, total, order] = await Promise.all([
      this.prisma.participation.findMany({
        where,
        orderBy: substituteOrder,
        skip: page.offset,
        take: page.limit,
        select: {
          id: true,
          userId: true,
          createdAt: true,
          user: { select: applicantSelect },
        },
      }),
      this.prisma.participation.count({ where }),
      this.substituteIdsInOrder(this.prisma, eventId),
    ]);
    const positions = new Map(order.map((row, index) => [row.id, index + 1]));
    const requests = await this.prisma.participationRequest.findMany({
      where: {
        eventId,
        status: RequestStatus.APPROVED,
        userId: { in: substitutes.map((row) => row.userId) },
      },
      orderBy: { decidedAt: 'desc' },
      select: { userId: true, message: true, decidedAt: true },
    });
    const approvals = new Map<string, (typeof requests)[number]>();
    for (const request of requests) {
      if (!approvals.has(request.userId)) {
        approvals.set(request.userId, request);
      }
    }
    return {
      items: substitutes.map((row) => ({
        id: row.id,
        status: 'WAITLISTED',
        userId: row.userId,
        message: approvals.get(row.userId)?.message ?? null,
        // Since the approval that made them a substitute: reordering rewrites
        // `updatedAt`. The demo data has substitutes without a request.
        changedAt: approvals.get(row.userId)?.decidedAt ?? row.createdAt,
        substitutePosition: positions.get(row.id) ?? null,
        asksAgain: false,
        attended: null,
        person: mapApplicant(row.user),
      })),
      total,
    };
  }

  // The people who gave their seat back, with their words to the
  // organizers. Someone who asked again since is still here: the request
  // waits on the requests tab, the seat stays given back until it is approved.
  private async getCancelledSeats(
    eventId: string,
    page: Page,
    hiddenUserIds: string[],
  ): Promise<ParticipantRecordPage> {
    const where = {
      eventId,
      status: ParticipationStatus.CANCELLED,
      ...notAmong(hiddenUserIds),
    };
    const [seats, total] = await this.prisma.$transaction([
      this.prisma.participation.findMany({
        where,
        orderBy: [{ cancelledAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        select: {
          id: true,
          userId: true,
          cancelledAt: true,
          updatedAt: true,
          cancellationMessage: true,
          user: { select: applicantSelect },
        },
      }),
      this.prisma.participation.count({ where }),
    ]);
    const asking = await this.prisma.participationRequest.findMany({
      where: {
        eventId,
        status: RequestStatus.PENDING,
        userId: { in: seats.map((seat) => seat.userId) },
      },
      select: { userId: true },
    });
    const askingIds = new Set(asking.map((request) => request.userId));
    return {
      items: seats.map((seat) => ({
        id: seat.id,
        status: 'CANCELLED',
        userId: seat.userId,
        message: seat.cancellationMessage,
        changedAt: seat.cancelledAt ?? seat.updatedAt,
        substitutePosition: null,
        asksAgain: askingIds.has(seat.userId),
        attended: null,
        person: mapApplicant(seat.user),
      })),
      total,
    };
  }

  // A rejection is final for the event (ADR-0013): one per person.
  private async getRejected(
    eventId: string,
    page: Page,
    hiddenUserIds: string[],
  ): Promise<DecidedRequestPage> {
    const where = {
      eventId,
      status: RequestStatus.REJECTED,
      ...notAmong(hiddenUserIds),
    };
    const [requests, total] = await this.prisma.$transaction([
      this.prisma.participationRequest.findMany({
        where,
        orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
        skip: page.offset,
        take: page.limit,
        include: { user: { select: applicantSelect } },
      }),
      this.prisma.participationRequest.count({ where }),
    ]);
    return {
      items: requests.map((request) => ({
        id: request.id,
        status: 'REJECTED',
        userId: request.userId,
        message: request.message,
        changedAt: request.decidedAt ?? request.requestedAt,
        applicant: mapApplicant(request.user),
      })),
      total,
    };
  }

  // The people whose last word was taking their request back: once per
  // person, and not when they asked again, got a seat or were rejected since.
  private async getWithdrawn(
    eventId: string,
    page: Page,
    hiddenUserIds: string[],
  ): Promise<DecidedRequestPage> {
    const where = {
      eventId,
      status: RequestStatus.WITHDRAWN,
      ...notAmong(hiddenUserIds),
      user: {
        participationRequests: {
          none: {
            eventId,
            status: {
              in: [
                RequestStatus.PENDING,
                RequestStatus.APPROVED,
                RequestStatus.REJECTED,
              ],
            },
          },
        },
        participations: {
          none: { eventId, status: ParticipationStatus.APPROVED },
        },
      },
    } satisfies Prisma.ParticipationRequestWhereInput;
    const [requests, people] = await this.prisma.$transaction([
      this.prisma.participationRequest.findMany({
        where,
        orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }],
        distinct: ['userId'],
        skip: page.offset,
        take: page.limit,
        include: { user: { select: applicantSelect } },
      }),
      this.prisma.participationRequest.findMany({
        where,
        distinct: ['userId'],
        select: { userId: true },
      }),
    ]);
    return {
      items: requests.map((request) => ({
        id: request.id,
        status: 'WITHDRAWN',
        userId: request.userId,
        message: request.message,
        changedAt: request.decidedAt ?? request.requestedAt,
        applicant: mapApplicant(request.user),
      })),
      total: people.length,
    };
  }

  // Null when the person already has a pending request on the event: the
  // partial unique index `participation_request_one_pending_key` settles two
  // requests sent at the same moment, which a read before the write cannot.
  // The event row is locked first, like in createApproved, so a request cannot
  // slip in after the event was cancelled or started; the reason comes back
  // instead of a request then.
  async createPending(data: {
    eventId: string;
    userId: string;
    message?: string;
    at: Date;
  }): Promise<ParticipationRequest | null | EventStateViolation> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockEvent(tx, data.eventId);
        const closed = await eventClosed(tx, data.eventId, data.at);
        if (closed) return closed;
        const request = await tx.participationRequest.create({
          data: {
            eventId: data.eventId,
            userId: data.userId,
            message: data.message ?? null,
            status: RequestStatus.PENDING,
          },
        });
        // Asking is what the watching was for.
        await stopWatching(tx, data.eventId, data.userId);
        return mapToDomain(request);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return null;
      }
      throw error;
    }
  }

  // The approved request and the seat it takes, or on a full event the
  // place among the substitutes (ADR-0051), in one transaction. Returns the
  // reason instead when there is room for neither any more, the person got
  // a seat or a place in another window, or the event closed (cancelled,
  // started) since the service read it.
  async createApproved(data: {
    eventId: string;
    userId: string;
    message?: string;
    at: Date;
  }): Promise<
    | Joined
    | Extract<
        JoinRuleViolation,
        'EVENT_FULL' | 'SUBSTITUTES_FULL' | 'HAS_SEAT' | 'IS_SUBSTITUTE'
      >
    | EventStateViolation
  > {
    return this.prisma.$transaction(async (tx) => {
      await lockEvent(tx, data.eventId);
      const closed = await eventClosed(tx, data.eventId, data.at);
      if (closed) return closed;
      const outcome = await joinOutcomeIn(tx, data.eventId, data.userId);
      if (outcome !== 'SEAT' && outcome !== 'SUBSTITUTE') return outcome;

      const request = await tx.participationRequest.create({
        data: {
          eventId: data.eventId,
          userId: data.userId,
          message: data.message ?? null,
          status: RequestStatus.APPROVED,
          requestedAt: data.at,
          decidedAt: data.at,
        },
      });
      await join(tx, data.eventId, data.userId, outcome);
      return { request: mapToDomain(request), joined: outcome };
    });
  }

  // The organizer's approval and the seat it takes, or on a full event the
  // place among the substitutes (ADR-0051), in one transaction under the
  // same lock as `createApproved`. Returns the reason instead when the request
  // stopped waiting, there is room for neither any more, or the applicant
  // already has a seat or a place.
  async approvePending(data: {
    eventId: string;
    requestId: string;
    message?: string;
    decidedById?: string;
    at: Date;
  }): Promise<
    | Joined
    | Extract<
        DecisionRuleViolation,
        | 'EVENT_FULL'
        | 'SUBSTITUTES_FULL'
        | 'NOT_PENDING'
        | 'APPLICANT_HAS_SEAT'
        | EventStateViolation
      >
  > {
    return this.prisma.$transaction(async (tx) => {
      await lockEvent(tx, data.eventId);
      const closed = await eventClosed(tx, data.eventId, data.at);
      if (closed) return closed;
      const request = await tx.participationRequest.findFirst({
        where: { id: data.requestId, eventId: data.eventId },
      });
      if (request?.status !== RequestStatus.PENDING) return 'NOT_PENDING';
      const outcome = await joinOutcomeIn(tx, data.eventId, request.userId);
      if (outcome === 'HAS_SEAT' || outcome === 'IS_SUBSTITUTE') {
        return 'APPLICANT_HAS_SEAT';
      }
      if (outcome !== 'SEAT' && outcome !== 'SUBSTITUTE') return outcome;

      // Withdrawing takes no lock on the event, so the request may have
      // stopped waiting since the read above.
      const { count } = await tx.participationRequest.updateMany({
        where: { id: request.id, status: RequestStatus.PENDING },
        data: {
          status: RequestStatus.APPROVED,
          decidedAt: data.at,
          decidedById: data.decidedById,
          decisionMessage: data.message ?? null,
        },
      });
      if (count === 0) return 'NOT_PENDING';
      await join(tx, data.eventId, request.userId, outcome);
      return {
        request: mapToDomain({
          ...request,
          status: RequestStatus.APPROVED,
          decidedAt: data.at,
          decisionMessage: data.message ?? null,
        }),
        joined: outcome,
      };
    });
  }

  // Null when the request no longer waits, withdrawn or decided by
  // someone else meanwhile. A rejection takes no seat, so it needs no lock.
  async rejectPending(data: {
    eventId: string;
    requestId: string;
    message?: string;
    decidedById?: string;
    at: Date;
  }): Promise<ParticipationRequest | null> {
    const { count } = await this.prisma.participationRequest.updateMany({
      where: {
        id: data.requestId,
        eventId: data.eventId,
        status: RequestStatus.PENDING,
      },
      data: {
        status: RequestStatus.REJECTED,
        decidedAt: data.at,
        decidedById: data.decidedById,
        decisionMessage: data.message ?? null,
      },
    });
    if (count === 0) return null;
    const request = await this.prisma.participationRequest.findUniqueOrThrow({
      where: { id: data.requestId },
    });
    return mapToDomain(request);
  }

  // False when there was no pending request to withdraw.
  async withdrawPending(
    eventId: string,
    userId: string,
    at: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.participationRequest.updateMany({
      where: { eventId, userId, status: RequestStatus.PENDING },
      data: { status: RequestStatus.WITHDRAWN, decidedAt: at },
    });
    return count > 0;
  }

  // The participant gives the seat back, with their message to the
  // organizers. Under the event lock like taking a seat, so it cannot slip in
  // after the event started or was cancelled; returns the reason then, or
  // NO_SEAT when there was no seat to give back. Once it is cancelled, the
  // free seats just before and right after, counted under the lock.
  async cancelSeat(data: {
    eventId: string;
    userId: string;
    message: string;
    at: Date;
  }): Promise<CancelRuleViolation | SpotChange> {
    return this.prisma.$transaction(async (tx) => {
      await lockEvent(tx, data.eventId);
      const closed = await eventClosed(tx, data.eventId, data.at);
      if (closed) return closed;
      const freeSpotsBefore = await freeSpotsOf(tx, data.eventId);
      const { count } = await tx.participation.updateMany({
        where: {
          eventId: data.eventId,
          userId: data.userId,
          status: ParticipationStatus.APPROVED,
        },
        data: {
          status: ParticipationStatus.CANCELLED,
          cancelledAt: data.at,
          cancellationMessage: data.message,
        },
      });
      if (count === 0) return 'NO_SEAT';
      return {
        freeSpotsBefore,
        freeSpotsAfter: await freeSpotsOf(tx, data.eventId),
      };
    });
  }

  // ADR-0051: the substitute leaves the waitlist, under the event lock
  // so it cannot cross their promotion to a seat. They never had a seat this
  // time, so the row goes, and their approved requests become withdrawn: the
  // person is free to ask again, and the organizers see them among the
  // withdrawn. A seat they had given back before had left its row to this
  // place already, as taking a seat again does.
  async leaveSubstitutes(data: {
    eventId: string;
    userId: string;
    at: Date;
  }): Promise<LeaveSubstitutesViolation | null> {
    return this.prisma.$transaction(async (tx) => {
      await lockEvent(tx, data.eventId);
      const closed = await eventClosed(tx, data.eventId, data.at);
      if (closed) return closed;
      const { count } = await tx.participation.deleteMany({
        where: {
          eventId: data.eventId,
          userId: data.userId,
          status: ParticipationStatus.WAITLISTED,
        },
      });
      if (count === 0) return 'NOT_SUBSTITUTE';
      await tx.participationRequest.updateMany({
        where: {
          eventId: data.eventId,
          userId: data.userId,
          status: RequestStatus.APPROVED,
        },
        data: { status: RequestStatus.WITHDRAWN, decidedAt: data.at },
      });
      return null;
    });
  }

  // ADR-0051: an organizer moves a substitute to the given place (from 1;
  // past the last it means the last). Under the event lock, so promotions
  // and other moves queue up; the places are written again 1..n.
  async moveSubstitute(data: {
    eventId: string;
    substituteId: string;
    position: number;
    at: Date;
  }): Promise<ReorderSubstitutesViolation | null> {
    return this.prisma.$transaction(async (tx) => {
      await lockEvent(tx, data.eventId);
      const closed = await eventClosed(tx, data.eventId, data.at);
      if (closed) return closed;
      const order = await this.substituteIdsInOrder(tx, data.eventId);
      const moved = order.find((row) => row.id === data.substituteId);
      if (!moved) return 'NOT_SUBSTITUTE';
      const rest = order.filter((row) => row !== moved);
      const index = Math.min(Math.max(data.position, 1), order.length) - 1;
      const reordered = [...rest.slice(0, index), moved, ...rest.slice(index)];
      for (const [position, row] of reordered.entries()) {
        if (row.waitlistPosition === position + 1) continue;
        await tx.participation.update({
          where: { id: row.id },
          data: { waitlistPosition: position + 1 },
        });
      }
      return null;
    });
  }

  // ADR-0022: an administrator blocked two people from each other.
  // Wherever one of them organizes an event still to come, the other's
  // waiting request is closed and their seat (or invitation) is cancelled,
  // quietly: no message, nothing counted as late. A substitute never had a
  // seat to give back, and an organizer who made the block still sees the
  // person, so their row goes and the approved request is closed (ADR-0051).
  // Returns, for each event where a seat went, the free seats just
  // before and right after, counted under the locks of those events.
  async detachBlockedPair(
    a: string,
    b: string,
    at: Date,
  ): Promise<(SpotChange & { eventId: string })[]> {
    const pairs = [
      [a, b],
      [b, a],
    ];
    const eventsOf = (organizerId: string): Prisma.EventWhereInput => ({
      endAt: { gt: at },
      OR: [{ organizerId }, { coOrganizers: { some: { id: organizerId } } }],
    });
    return this.prisma.$transaction(async (tx) => {
      const seats = await tx.participation.findMany({
        where: {
          OR: pairs.map(([organizerId, userId]) => ({
            userId,
            // The substitutes too: a promotion running meanwhile must not
            // give a seat to someone just blocked.
            status: {
              in: [
                ParticipationStatus.APPROVED,
                ParticipationStatus.WAITLISTED,
              ],
            },
            event: eventsOf(organizerId),
          })),
        },
        select: { eventId: true },
      });
      // In one order, so two blocks at once cannot lock in a circle.
      const eventIds = [...new Set(seats.map((seat) => seat.eventId))].sort();
      const freeSpotsBefore = new Map<string, number>();
      for (const eventId of eventIds) {
        await lockEvent(tx, eventId);
        freeSpotsBefore.set(eventId, await freeSpotsOf(tx, eventId));
      }
      for (const [organizerId, userId] of pairs) {
        const event = eventsOf(organizerId);
        await tx.participationRequest.updateMany({
          where: { userId, status: RequestStatus.PENDING, event },
          data: { status: RequestStatus.CLOSED, decidedAt: at },
        });
        const places = await tx.participation.findMany({
          where: { userId, status: ParticipationStatus.WAITLISTED, event },
          select: { id: true, eventId: true },
        });
        await tx.participationRequest.updateMany({
          where: {
            userId,
            status: RequestStatus.APPROVED,
            eventId: { in: places.map((place) => place.eventId) },
          },
          data: { status: RequestStatus.CLOSED, decidedAt: at },
        });
        await tx.participation.deleteMany({
          where: { id: { in: places.map((place) => place.id) } },
        });
        await tx.participation.updateMany({
          where: {
            userId,
            status: {
              in: [ParticipationStatus.APPROVED, ParticipationStatus.INVITED],
            },
            event,
          },
          data: {
            status: ParticipationStatus.CANCELLED,
            cancelledAt: at,
            offerExpiresAt: null,
          },
        });
      }
      const changes: (SpotChange & { eventId: string })[] = [];
      for (const eventId of eventIds) {
        const change = {
          eventId,
          freeSpotsBefore: freeSpotsBefore.get(eventId) ?? 0,
          freeSpotsAfter: await freeSpotsOf(tx, eventId),
        };
        // A substitute leaving frees no seat.
        if (change.freeSpotsAfter > change.freeSpotsBefore)
          changes.push(change);
      }
      return changes;
    });
  }
}
