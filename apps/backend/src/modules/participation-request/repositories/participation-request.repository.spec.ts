// Taking a seat with automatic approval and by the organizer's
// approval against a real PostgreSQL, because what keeps two people
// off the last seat is a row lock. Like the schema specs it only runs on
// request:
//   DB_TESTS=1 pnpm backend test participation-request.repository
//
// Two transactions have to see each other's commits, so the cases write for
// real and delete what they created afterwards.
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ApprovalMode,
  EventStatus,
  ParticipationStatus,
  Prisma,
  VenueType,
} from '@/generated/prisma/client';
import { applicationStatusOf } from '@/modules/my-events/domain/my-events';
import { ParticipationRequestRepository } from './participation-request.repository';

// ADR-0022: hidden means since when and why (CHECK event_hidden_all_or_nothing).
const HIDDEN = {
  isHidden: true,
  hiddenAt: new Date('2030-01-01T00:00:00Z'),
  hiddenReason: 'Skryto správcem v testu.',
} as const;

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('ParticipationRequestRepository', () => {
  const prisma = new PrismaService();
  const repository = new ParticipationRequestRepository(prisma);
  const at = new Date('2029-12-31T10:00:00Z');
  const created = {
    eventIds: [] as string[],
    userIds: [] as string[],
    categoryIds: [] as string[],
  };

  afterEach(async () => {
    // The event first, its organizer cannot go while it exists; requests and
    // participations go with the event.
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: created.categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: created.categoryIds } },
    });
    created.eventIds = [];
    created.userIds = [];
    created.categoryIds = [];
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const random = (): string => Math.random().toString(36).slice(2);

  // An event with `freeSpots` seats left out of four, and `applicants` people
  // who do not organize it. Substitutes are on, as for every new event.
  const eventWith = async (
    freeSpots: number,
    applicants: number,
    substitutes: { allowsSubstitutes?: boolean; maxSubstitutes?: number } = {},
  ): Promise<{ eventId: string; userIds: string[] }> => {
    const [organizerId, ...userIds] = await Promise.all(
      Array.from({ length: applicants + 1 }, async () => {
        const user = await prisma.user.create({
          data: {
            id: `test-${random()}`,
            name: 'Test',
            email: `test-${random()}@example.com`,
            emailVerified: true,
            createdAt: at,
            updatedAt: at,
          },
        });
        created.userIds.push(user.id);
        return user.id;
      }),
    );
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${random()}`,
        icon: `cat-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    created.categoryIds.push(category.id);
    const activity = await prisma.activity.create({
      data: {
        name: `act-${random()}`,
        icon: 'florbal',
        categoryId: category.id,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 4,
      },
    });
    const start = new Date('2030-01-01T18:00:00Z');
    const event = await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: EventStatus.PUBLISHED,
        approvalMode: ApprovalMode.AUTOMATIC,
        venueType: VenueType.PLACE,
        startAt: start,
        endAt: new Date(start.getTime() + 2 * 3600 * 1000),
        minParticipants: 2,
        maxParticipants: 4,
        externalOccupiedSpots: 4 - freeSpots,
        ...substitutes,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId: activity.id,
        organizerId: organizerId!,
      },
    });
    created.eventIds.push(event.id);
    return { eventId: event.id, userIds };
  };

  // The "Zajímá mě" list asks about the events it shows.
  describe('getApplicationFactsOf', () => {
    it('returns the own seat and requests of the given events, in the order given', async () => {
      const applied = await eventWith(2, 2);
      const untouched = await eventWith(1, 2);
      const [me, other] = applied.userIds as [string, string];
      await prisma.participationRequest.createMany({
        data: [
          { eventId: applied.eventId, userId: me },
          // Someone else's seat on the other event is not mine.
          { eventId: untouched.eventId, userId: other },
        ],
      });
      await prisma.participation.create({
        data: {
          eventId: untouched.eventId,
          userId: other,
          status: ParticipationStatus.APPROVED,
        },
      });

      const result = await repository.getApplicationFactsOf(me, [
        untouched.eventId,
        applied.eventId,
        'gone',
      ]);

      expect(result).toEqual([
        {
          eventId: untouched.eventId,
          eventStatus: 'PUBLISHED',
          seat: null,
          requests: [],
        },
        {
          eventId: applied.eventId,
          eventStatus: 'PUBLISHED',
          seat: null,
          requests: ['PENDING'],
        },
      ]);
    });

    it('asks nothing for no events', async () => {
      expect(await repository.getApplicationFactsOf('anyone', [])).toEqual([]);
    });
  });

  describe('getApplicationFacts', () => {
    const before = new Date('2029-12-31T10:00:00Z');
    const page = { limit: 10, offset: 0 };
    const february = {
      startAt: new Date('2030-02-01T18:00:00Z'),
      endAt: new Date('2030-02-01T20:00:00Z'),
    };

    it('returns only the own seat and requests, soonest event first', async () => {
      const first = await eventWith(2, 2);
      const second = await eventWith(2, 2);
      const [me, other] = first.userIds as [string, string];
      await prisma.event.update({
        where: { id: second.eventId },
        data: february,
      });
      await prisma.participationRequest.createMany({
        data: [
          { eventId: first.eventId, userId: me },
          { eventId: first.eventId, userId: other },
          {
            eventId: second.eventId,
            userId: me,
            status: 'REJECTED',
            decidedAt: before,
          },
        ],
      });
      await prisma.participation.create({
        data: {
          eventId: second.eventId,
          userId: me,
          status: ParticipationStatus.CANCELLED,
        },
      });

      const result = await repository.getApplicationFacts(me, before, page);

      expect(result.total).toBe(2);
      expect(result.items).toEqual([
        {
          eventId: first.eventId,
          eventStatus: 'PUBLISHED',
          seat: null,
          requests: ['PENDING'],
        },
        {
          eventId: second.eventId,
          eventStatus: 'PUBLISHED',
          seat: 'CANCELLED',
          requests: ['REJECTED'],
        },
      ]);
    });

    it('pages the events and counts them all', async () => {
      const { eventId, userIds } = await eventWith(2, 1);
      const later = await eventWith(2, 0);
      const me = userIds[0]!;
      await prisma.event.update({
        where: { id: later.eventId },
        data: february,
      });
      await prisma.participationRequest.createMany({
        data: [
          { eventId, userId: me },
          { eventId: later.eventId, userId: me },
        ],
      });

      const result = await repository.getApplicationFacts(me, before, {
        limit: 1,
        offset: 1,
      });

      expect(result.total).toBe(2);
      expect(result.items.map((item) => item.eventId)).toEqual([later.eventId]);
    });

    it.each([
      ['hidden', HIDDEN],
      ['a draft', { status: 'DRAFT' as const }],
    ])('leaves out an event that is %s', async (_, change) => {
      const { eventId, userIds } = await eventWith(2, 1);
      await prisma.participationRequest.create({
        data: { eventId, userId: userIds[0]! },
      });
      await prisma.event.update({ where: { id: eventId }, data: change });

      const result = await repository.getApplicationFacts(
        userIds[0]!,
        before,
        page,
      );

      expect(result).toEqual({ items: [], total: 0 });
    });

    // Waiting and approved applications to events still on first,
    // soonest first; everything else after them, latest first.
    it('puts what is still on first and the rest after it, latest first', async () => {
      const {
        eventId: pendingSoon,
        userIds: [me],
      } = await eventWith(2, 1);
      const on = async (
        day: string,
        change: Prisma.EventUpdateInput = {},
      ): Promise<string> => {
        const { eventId } = await eventWith(2, 0);
        await prisma.event.update({
          where: { id: eventId },
          data: {
            startAt: new Date(`${day}T18:00:00Z`),
            endAt: new Date(`${day}T20:00:00Z`),
            ...change,
          },
        });
        return eventId;
      };
      const approvedLate = await on('2030-02-01');
      const approvedByRequest = await on('2030-03-01');
      const rejected = await on('2030-01-15');
      const withdrawn = await on('2030-01-20');
      const calledOff = await on('2030-01-10', { status: 'CANCELLED' });
      const seatGivenUp = await on('2030-01-05');
      const overApproved = await on('2029-12-20');
      const finished = await on('2029-12-25', { status: 'FINISHED' });
      const userId = me!;
      const decided = { decidedAt: before };
      await prisma.participationRequest.createMany({
        data: [
          { eventId: pendingSoon, userId },
          { eventId: approvedLate, userId, status: 'APPROVED', ...decided },
          {
            eventId: approvedByRequest,
            userId,
            status: 'APPROVED',
            ...decided,
          },
          { eventId: rejected, userId, status: 'REJECTED', ...decided },
          { eventId: withdrawn, userId, status: 'WITHDRAWN', ...decided },
          { eventId: calledOff, userId },
          { eventId: seatGivenUp, userId, status: 'APPROVED', ...decided },
          { eventId: overApproved, userId, status: 'APPROVED', ...decided },
        ],
      });
      await prisma.participation.createMany({
        data: [
          { eventId: approvedLate, userId, status: 'APPROVED' },
          { eventId: seatGivenUp, userId, status: 'CANCELLED' },
          { eventId: overApproved, userId, status: 'APPROVED' },
          { eventId: finished, userId, status: 'APPROVED' },
        ],
      });

      const result = await repository.getApplicationFacts(userId, before, {
        limit: 20,
        offset: 0,
      });

      expect(result.total).toBe(9);
      expect(
        result.items.map((item) => [item.eventId, applicationStatusOf(item)]),
      ).toEqual([
        [pendingSoon, 'PENDING'],
        [approvedLate, 'APPROVED'],
        [approvedByRequest, 'APPROVED'],
        [withdrawn, 'WITHDRAWN'],
        [rejected, 'REJECTED'],
        [calledOff, 'EVENT_CANCELLED'],
        [seatGivenUp, 'WITHDRAWN'],
        [finished, 'APPROVED'],
        [overApproved, 'APPROVED'],
      ]);
    });

    it('narrows the events by the filter of the event list', async () => {
      const {
        eventId: florbal,
        userIds: [me],
      } = await eventWith(2, 1);
      const { eventId: other } = await eventWith(2, 0);
      await prisma.event.update({
        where: { id: florbal },
        data: { title: 'Večerní florbal' },
      });
      await prisma.participationRequest.createMany({
        data: [
          { eventId: florbal, userId: me! },
          { eventId: other, userId: me! },
        ],
      });

      const result = await repository.getApplicationFacts(me!, before, page, {
        activityIds: [],
        search: 'VECERNI',
        location: 'praha',
        dateFrom: '2030-01-01',
        dateTo: '2030-01-01',
      });

      expect(result.total).toBe(1);
      expect(result.items.map((item) => item.eventId)).toEqual([florbal]);
    });

    // ADR-0035: the list follows who may see the event, so a private or
    // a group-only one stays while the person is on it and goes with the access.
    it.each(['PRIVATE', 'GROUP_ONLY'] as const)(
      'keeps a %s event only for someone still on it',
      async (visibility) => {
        const { eventId, userIds } = await eventWith(3, 4);
        await prisma.event.update({
          where: { id: eventId },
          data: { visibility },
        });
        const [seated, pending, rejected, gone] = userIds as [
          string,
          string,
          string,
          string,
        ];
        await prisma.participation.createMany({
          data: [
            { eventId, userId: seated, status: 'APPROVED' },
            { eventId, userId: gone, status: 'CANCELLED' },
          ],
        });
        await prisma.participationRequest.createMany({
          data: [
            { eventId, userId: pending },
            { eventId, userId: rejected, status: 'REJECTED', decidedAt: at },
          ],
        });

        const totals = await Promise.all(
          [seated, pending, rejected, gone].map(
            async (userId) =>
              (await repository.getApplicationFacts(userId, before, page))
                .total,
          ),
        );

        expect(totals).toEqual([1, 1, 0, 0]);
      },
    );

    // ADR-0051: a substitute waits for a seat on the event.
    it('lists an event where the person waits as a substitute, as one still on', async () => {
      const { eventId, userIds } = await eventWith(0, 1);
      await repository.createApproved({ eventId, userId: userIds[0]!, at });

      const result = await repository.getApplicationFacts(
        userIds[0]!,
        before,
        page,
      );

      expect(result.items).toEqual([
        {
          eventId,
          eventStatus: 'PUBLISHED',
          seat: 'WAITLISTED',
          requests: ['APPROVED'],
        },
      ]);
      expect(applicationStatusOf(result.items[0]!)).toBe('SUBSTITUTE');
    });
  });

  describe('createPending', () => {
    it.each([
      ['cancelled', { status: 'CANCELLED' as const }, 'EVENT_CANCELLED'],
      [
        'started',
        { startAt: new Date('2029-12-31T09:00:00Z') },
        'EVENT_STARTED',
      ],
    ])(
      'refuses a request on an event that was %s after the service read it',
      async (_, change, violation) => {
        const { eventId, userIds } = await eventWith(2, 1);
        await prisma.event.update({ where: { id: eventId }, data: change });

        await expect(
          repository.createPending({ eventId, userId: userIds[0]!, at }),
        ).resolves.toBe(violation);
        await expect(
          prisma.participationRequest.count({ where: { eventId } }),
        ).resolves.toBe(0);
      },
    );
  });

  // Asking to join is what the watching was for; it stops with the
  // request, in the same transaction, and the event stays saved.
  describe('createPending', () => {
    it('stops the applicant watching the event for a free seat', async () => {
      const {
        eventId,
        userIds: [userId, other],
      } = await eventWith(1, 2);
      await prisma.eventInterest.createMany({
        data: [
          { userId: userId!, eventId, watchesFreeSpot: true },
          { userId: other!, eventId, watchesFreeSpot: true },
        ],
      });

      await expect(
        repository.createPending({ eventId, userId: userId!, at }),
      ).resolves.toMatchObject({ status: 'PENDING' });

      await expect(
        prisma.eventInterest.findMany({
          where: { eventId },
          select: { userId: true, watchesFreeSpot: true },
        }),
      ).resolves.toEqual(
        expect.arrayContaining([
          { userId: userId!, watchesFreeSpot: false },
          { userId: other!, watchesFreeSpot: true },
        ]),
      );
    });
  });

  describe('createApproved', () => {
    // Whoever gets a seat stops watching for one; the event stays saved.
    it('stops the new participant watching the event for a free seat', async () => {
      const {
        eventId,
        userIds: [userId, other],
      } = await eventWith(1, 2);
      await prisma.eventInterest.createMany({
        data: [
          { userId: userId!, eventId, watchesFreeSpot: true },
          { userId: other!, eventId, watchesFreeSpot: true },
        ],
      });

      await repository.createApproved({ eventId, userId: userId!, at });

      await expect(
        prisma.eventInterest.findMany({
          where: { eventId },
          select: { userId: true, watchesFreeSpot: true },
          orderBy: { userId: 'asc' },
        }),
      ).resolves.toEqual(
        [
          { userId: userId!, watchesFreeSpot: false },
          { userId: other!, watchesFreeSpot: true },
        ].sort((a, b) => a.userId.localeCompare(b.userId)),
      );
    });

    it('creates the approved request and the seat it takes', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);

      await expect(
        repository.createApproved({
          eventId,
          userId: userId!,
          message: 'Ahoj',
          at,
        }),
      ).resolves.toMatchObject({
        request: {
          status: 'APPROVED',
          message: 'Ahoj',
          requestedAt: at,
          decidedAt: at,
        },
        joined: 'SEAT',
      });
      await expect(
        prisma.participation.findMany({
          where: { eventId },
          select: { userId: true, status: true },
        }),
      ).resolves.toEqual([{ userId, status: ParticipationStatus.APPROVED }]);
    });

    it('refuses a seat on an event cancelled after the service read it', async () => {
      const { eventId, userIds } = await eventWith(2, 1);
      await prisma.event.update({
        where: { id: eventId },
        data: { status: 'CANCELLED' },
      });

      await expect(
        repository.createApproved({ eventId, userId: userIds[0]!, at }),
      ).resolves.toBe('EVENT_CANCELLED');
      await expect(
        prisma.participation.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });

    it('gives the last seat to only one of two people taking it at once', async () => {
      const { eventId, userIds } = await eventWith(1, 2, {
        allowsSubstitutes: false,
      });

      const results = await Promise.all(
        userIds.map((userId) =>
          repository.createApproved({ eventId, userId, at }),
        ),
      );

      expect(results.filter((result) => result === 'EVENT_FULL')).toHaveLength(
        1,
      );
      await expect(
        prisma.participation.count({
          where: { eventId, status: ParticipationStatus.APPROVED },
        }),
      ).resolves.toBe(1);
      await expect(
        prisma.participationRequest.count({ where: { eventId } }),
      ).resolves.toBe(1);
    });

    it('gives one person one seat when two windows take it at once', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(2, 1);

      const results = await Promise.all(
        [1, 2].map(() =>
          repository.createApproved({ eventId, userId: userId!, at }),
        ),
      );

      expect(results).toContain('HAS_SEAT');
      await expect(
        prisma.participationRequest.count({ where: { eventId } }),
      ).resolves.toBe(1);
    });

    it('turns an earlier cancelled seat into the seat, without its message', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await prisma.participation.create({
        data: {
          eventId,
          userId: userId!,
          status: ParticipationStatus.CANCELLED,
          cancelledAt: at,
          cancellationMessage: 'Nemůžu, promiňte.',
        },
      });

      await expect(
        repository.createApproved({ eventId, userId: userId!, at }),
      ).resolves.toMatchObject({ joined: 'SEAT' });
      await expect(
        prisma.participation.findUniqueOrThrow({
          where: { eventId_userId: { eventId, userId: userId! } },
        }),
      ).resolves.toMatchObject({
        status: ParticipationStatus.APPROVED,
        cancellationMessage: null,
      });
    });

    // ADR-0051.
    describe('on a full event', () => {
      it('makes the person the last substitute and stops their watching', async () => {
        const {
          eventId,
          userIds: [first, second],
        } = await eventWith(0, 2);
        await prisma.eventInterest.create({
          data: { userId: second!, eventId, watchesFreeSpot: true },
        });

        await expect(
          repository.createApproved({ eventId, userId: first!, at }),
        ).resolves.toMatchObject({ joined: 'SUBSTITUTE' });
        await repository.createApproved({ eventId, userId: second!, at });

        await expect(
          prisma.participation.findMany({
            where: { eventId },
            orderBy: { waitlistPosition: 'asc' },
            select: { userId: true, status: true, waitlistPosition: true },
          }),
        ).resolves.toEqual([
          {
            userId: first,
            status: ParticipationStatus.WAITLISTED,
            waitlistPosition: 1,
          },
          {
            userId: second,
            status: ParticipationStatus.WAITLISTED,
            waitlistPosition: 2,
          },
        ]);
        await expect(
          prisma.eventInterest.findFirstOrThrow({
            where: { eventId, userId: second! },
          }),
        ).resolves.toMatchObject({ watchesFreeSpot: false });
        await expect(
          repository.getSubstitutePosition(eventId, second!),
        ).resolves.toBe(2);
      });

      it('refuses someone who already waits as a substitute', async () => {
        const {
          eventId,
          userIds: [userId],
        } = await eventWith(0, 1);
        await repository.createApproved({ eventId, userId: userId!, at });

        await expect(
          repository.createApproved({ eventId, userId: userId!, at }),
        ).resolves.toBe('IS_SUBSTITUTE');
      });

      it('refuses when the organizer switched substitutes off', async () => {
        const {
          eventId,
          userIds: [userId],
        } = await eventWith(0, 1, { allowsSubstitutes: false });

        await expect(
          repository.createApproved({ eventId, userId: userId!, at }),
        ).resolves.toBe('EVENT_FULL');
      });

      it('takes no more substitutes than the maximum, also two at once', async () => {
        const { eventId, userIds } = await eventWith(0, 3, {
          maxSubstitutes: 2,
        });

        const results = await Promise.all(
          userIds.map((userId) =>
            repository.createApproved({ eventId, userId, at }),
          ),
        );

        expect(
          results.filter((result) => result === 'SUBSTITUTES_FULL'),
        ).toHaveLength(1);
        await expect(
          prisma.participation.count({
            where: { eventId, status: ParticipationStatus.WAITLISTED },
          }),
        ).resolves.toBe(2);
      });

      // A seat freed a moment ago is the first substitute's.
      it('makes a substitute of someone new while others wait for a free seat', async () => {
        const {
          eventId,
          userIds: [waiting, newcomer],
        } = await eventWith(0, 2);
        await repository.createApproved({ eventId, userId: waiting!, at });
        await prisma.event.update({
          where: { id: eventId },
          data: { externalOccupiedSpots: 3 },
        });

        await expect(
          repository.createApproved({ eventId, userId: newcomer!, at }),
        ).resolves.toMatchObject({ joined: 'SUBSTITUTE' });
      });
    });
  });

  // ADR-0051.
  describe('leaveSubstitutes', () => {
    it('takes the person off the substitutes and lets them ask again', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(0, 1);
      await repository.createApproved({ eventId, userId: userId!, at });

      await expect(
        repository.leaveSubstitutes({ eventId, userId: userId!, at }),
      ).resolves.toBeNull();
      await expect(
        prisma.participation.count({ where: { eventId } }),
      ).resolves.toBe(0);
      await expect(
        prisma.participationRequest.findMany({
          where: { eventId },
          select: { status: true, decidedAt: true },
        }),
      ).resolves.toEqual([{ status: 'WITHDRAWN', decidedAt: at }]);
      const [facts] = await repository.getApplicationFactsOf(userId!, [
        eventId,
      ]);
      expect(applicationStatusOf(facts!)).toBe('WITHDRAWN');
    });

    it('finds no place to leave for someone with a seat', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });

      await expect(
        repository.leaveSubstitutes({ eventId, userId: userId!, at }),
      ).resolves.toBe('NOT_SUBSTITUTE');
      await expect(
        prisma.participation.count({
          where: { eventId, status: ParticipationStatus.APPROVED },
        }),
      ).resolves.toBe(1);
    });

    it('refuses on an event cancelled after the service read it', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(0, 1);
      await repository.createApproved({ eventId, userId: userId!, at });
      await prisma.event.update({
        where: { id: eventId },
        data: { status: 'CANCELLED' },
      });

      await expect(
        repository.leaveSubstitutes({ eventId, userId: userId!, at }),
      ).resolves.toBe('EVENT_CANCELLED');
    });
  });

  // ADR-0051.
  describe('moveSubstitute', () => {
    const substitutesOf = async (eventId: string): Promise<string[]> =>
      (
        await repository.getParticipants(eventId, 'WAITLISTED', {
          limit: 10,
          offset: 0,
        })
      ).items.map((item) => `${item.substitutePosition}:${item.userId}`);

    it('moves a substitute to another place and numbers them all again', async () => {
      const { eventId, userIds } = await eventWith(0, 3);
      const [a, b, c] = userIds as [string, string, string];
      for (const userId of userIds) {
        await repository.createApproved({ eventId, userId, at });
      }
      const { id } = await prisma.participation.findUniqueOrThrow({
        where: { eventId_userId: { eventId, userId: c } },
      });

      await expect(
        repository.moveSubstitute({
          eventId,
          substituteId: id,
          position: 1,
          at,
        }),
      ).resolves.toBeNull();

      await expect(substitutesOf(eventId)).resolves.toEqual([
        `1:${c}`,
        `2:${a}`,
        `3:${b}`,
      ]);
    });

    it('keeps since when each of them has been a substitute', async () => {
      const { eventId, userIds } = await eventWith(0, 2);
      for (const userId of userIds) {
        await repository.createApproved({ eventId, userId, at });
      }
      const { id } = await prisma.participation.findUniqueOrThrow({
        where: { eventId_userId: { eventId, userId: userIds[1]! } },
      });

      await repository.moveSubstitute({
        eventId,
        substituteId: id,
        position: 1,
        at,
      });

      const { items } = await repository.getParticipants(
        eventId,
        'WAITLISTED',
        { limit: 10, offset: 0 },
      );
      expect(items.map((item) => item.changedAt)).toEqual([at, at]);
    });

    it('puts a substitute moved past the end last', async () => {
      const { eventId, userIds } = await eventWith(0, 2);
      const [a, b] = userIds as [string, string];
      for (const userId of userIds) {
        await repository.createApproved({ eventId, userId, at });
      }
      const { id } = await prisma.participation.findUniqueOrThrow({
        where: { eventId_userId: { eventId, userId: a } },
      });

      await repository.moveSubstitute({
        eventId,
        substituteId: id,
        position: 50,
        at,
      });

      await expect(substitutesOf(eventId)).resolves.toEqual([
        `1:${b}`,
        `2:${a}`,
      ]);
    });

    it('finds no substitute in a seat of the event', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });
      const { id } = await prisma.participation.findUniqueOrThrow({
        where: { eventId_userId: { eventId, userId: userId! } },
      });

      await expect(
        repository.moveSubstitute({
          eventId,
          substituteId: id,
          position: 1,
          at,
        }),
      ).resolves.toBe('NOT_SUBSTITUTE');
    });
  });

  describe('approvePending', () => {
    const pendingOf = async (
      eventId: string,
      userId: string,
    ): Promise<string> =>
      (
        await prisma.participationRequest.create({
          data: { eventId, userId, message: 'Ahoj' },
        })
      ).id;

    it('approves the waiting request and takes the seat', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      const requestId = await pendingOf(eventId, userId!);

      await expect(
        repository.approvePending({ eventId, requestId, at }),
      ).resolves.toMatchObject({
        request: {
          id: requestId,
          status: 'APPROVED',
          message: 'Ahoj',
          decidedAt: at,
        },
        joined: 'SEAT',
      });
      await expect(
        prisma.participation.findMany({
          where: { eventId },
          select: { userId: true, status: true },
        }),
      ).resolves.toEqual([{ userId, status: ParticipationStatus.APPROVED }]);
    });

    // The organizer's words are kept with the approval, and read back.
    it('keeps the message of the approval', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      const requestId = await pendingOf(eventId, userId!);

      await expect(
        repository.approvePending({ eventId, requestId, message: 'Vítej', at }),
      ).resolves.toMatchObject({ request: { decisionMessage: 'Vítej' } });
      await expect(
        prisma.participationRequest.findUniqueOrThrow({
          where: { id: requestId },
        }),
      ).resolves.toMatchObject({ decisionMessage: 'Vítej' });
    });

    // ADR-0051: the approval on a full event makes a substitute.
    it('makes the applicant a substitute on a full event', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(0, 1);
      const requestId = await pendingOf(eventId, userId!);

      await expect(
        repository.approvePending({ eventId, requestId, at }),
      ).resolves.toMatchObject({ joined: 'SUBSTITUTE' });
      await expect(
        prisma.participation.findMany({
          where: { eventId },
          select: { userId: true, status: true, waitlistPosition: true },
        }),
      ).resolves.toEqual([
        {
          userId,
          status: ParticipationStatus.WAITLISTED,
          waitlistPosition: 1,
        },
      ]);
    });

    it('gives the last seat to one of two requests approved at once, the other waits', async () => {
      const { eventId, userIds } = await eventWith(1, 2);
      const requestIds = await Promise.all(
        userIds.map((userId) => pendingOf(eventId, userId)),
      );

      const results = await Promise.all(
        requestIds.map((requestId) =>
          repository.approvePending({ eventId, requestId, at }),
        ),
      );

      expect(
        results
          .map((result) =>
            typeof result === 'string' ? result : result.joined,
          )
          .sort(),
      ).toEqual(['SEAT', 'SUBSTITUTE']);
    });

    it('gives the last seat to only one of two requests approved at once', async () => {
      const { eventId, userIds } = await eventWith(1, 2, {
        allowsSubstitutes: false,
      });
      const requestIds = await Promise.all(
        userIds.map((userId) => pendingOf(eventId, userId)),
      );

      const results = await Promise.all(
        requestIds.map((requestId) =>
          repository.approvePending({ eventId, requestId, at }),
        ),
      );

      expect(results.filter((result) => result === 'EVENT_FULL')).toHaveLength(
        1,
      );
      await expect(
        prisma.participation.count({
          where: { eventId, status: ParticipationStatus.APPROVED },
        }),
      ).resolves.toBe(1);
      await expect(
        prisma.participationRequest.count({
          where: { eventId, status: 'PENDING' },
        }),
      ).resolves.toBe(1);
    });

    it('approves one request once when two organizers approve it at once', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(2, 1);
      const requestId = await pendingOf(eventId, userId!);

      const results = await Promise.all(
        [1, 2].map(() => repository.approvePending({ eventId, requestId, at })),
      );

      expect(results).toContain('NOT_PENDING');
      await expect(
        prisma.participation.count({ where: { eventId } }),
      ).resolves.toBe(1);
    });

    it('leaves a withdrawn request as it is', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      const requestId = await pendingOf(eventId, userId!);
      await repository.withdrawPending(eventId, userId!, at);

      await expect(
        repository.approvePending({ eventId, requestId, at }),
      ).resolves.toBe('NOT_PENDING');
      await expect(
        prisma.participation.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });
  });

  // ADR-0051.
  describe('setAttendance', () => {
    it('marks the seat without moving since when it is held', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });
      const where = { eventId_userId: { eventId, userId: userId! } };
      const before = await prisma.participation.findUniqueOrThrow({ where });

      await expect(
        repository.setAttendance(eventId, before.id, false, []),
      ).resolves.toBe(true);

      await expect(
        prisma.participation.findUniqueOrThrow({ where }),
      ).resolves.toMatchObject({
        attended: false,
        updatedAt: before.updatedAt,
      });
      await expect(repository.getAttendance(eventId, userId!)).resolves.toBe(
        false,
      );
      // Someone hidden from the organizer is not on their list.
      await expect(
        repository.setAttendance(eventId, before.id, true, [userId!]),
      ).resolves.toBe(false);
    });
  });

  // The seats a block cancels, and what that frees.
  describe('detachBlockedPair', () => {
    it("cancels the seat on the other one's event and says it freed one", async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });
      const { organizerId } = await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { organizerId: true },
      });

      await expect(
        repository.detachBlockedPair(organizerId, userId!, at),
      ).resolves.toEqual([{ eventId, freeSpotsBefore: 0, freeSpotsAfter: 1 }]);
      await expect(repository.getSeatStatus(eventId, userId!)).resolves.toBe(
        'CANCELLED',
      );
    });

    // An organizer who blocked them still sees them, so a cancelled seat would
    // claim something that never happened.
    it('takes a substitute off the event as if they never had a seat', async () => {
      const {
        eventId,
        userIds: [userId, other],
      } = await eventWith(0, 2);
      await repository.createApproved({ eventId, userId: userId!, at });
      await repository.createApproved({ eventId, userId: other!, at });
      const { organizerId } = await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { organizerId: true },
      });

      await expect(
        repository.detachBlockedPair(organizerId, userId!, at),
      ).resolves.toEqual([]);

      await expect(
        repository.getSeatStatus(eventId, userId!),
      ).resolves.toBeNull();
      await expect(
        repository.getParticipants(eventId, 'CANCELLED', {
          limit: 10,
          offset: 0,
        }),
      ).resolves.toEqual({ items: [], total: 0 });
      await expect(
        prisma.participationRequest.findMany({
          where: { eventId, userId: userId! },
          select: { status: true, decidedAt: true },
        }),
      ).resolves.toEqual([{ status: 'CLOSED', decidedAt: at }]);
      // The other one moves to the front of the line.
      await expect(
        repository.getSubstitutePosition(eventId, other!),
      ).resolves.toBe(1);
    });

    it('frees nothing where neither had a seat', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      const { organizerId } = await prisma.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { organizerId: true },
      });

      await expect(
        repository.detachBlockedPair(organizerId, userId!, at),
      ).resolves.toEqual([]);
    });
  });

  // ADR-0017.
  describe('cancelSeat', () => {
    const message = 'Onemocněl jsem, promiňte.';

    it('gives the seat back with the message, and frees it', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });

      // The full event has a free seat again, counted under the lock.
      await expect(
        repository.cancelSeat({ eventId, userId: userId!, message, at }),
      ).resolves.toEqual({ freeSpotsBefore: 0, freeSpotsAfter: 1 });
      await expect(
        prisma.participation.findUniqueOrThrow({
          where: { eventId_userId: { eventId, userId: userId! } },
          select: {
            status: true,
            cancelledAt: true,
            cancellationMessage: true,
            isLateCancellation: true,
          },
        }),
      ).resolves.toEqual({
        status: ParticipationStatus.CANCELLED,
        cancelledAt: at,
        cancellationMessage: message,
        isLateCancellation: false,
      });
      await expect(repository.getSeatStatus(eventId, userId!)).resolves.toBe(
        'CANCELLED',
      );
      // The seat is free again: someone else can take it.
      await expect(
        repository.createApproved({ eventId, userId: userId!, at }),
      ).resolves.toMatchObject({ joined: 'SEAT' });
    });

    it('starts a seat taken again without the old message', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });
      await repository.cancelSeat({ eventId, userId: userId!, message, at });
      await repository.createApproved({ eventId, userId: userId!, at });

      await expect(
        prisma.participation.findUniqueOrThrow({
          where: { eventId_userId: { eventId, userId: userId! } },
          select: {
            status: true,
            cancelledAt: true,
            cancellationMessage: true,
          },
        }),
      ).resolves.toEqual({
        status: ParticipationStatus.APPROVED,
        cancelledAt: null,
        cancellationMessage: null,
      });
    });

    it('finds no seat to give back, twice or never taken', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await expect(
        repository.getSeatStatus(eventId, userId!),
      ).resolves.toBeNull();
      await expect(
        repository.cancelSeat({ eventId, userId: userId!, message, at }),
      ).resolves.toBe('NO_SEAT');

      await repository.createApproved({ eventId, userId: userId!, at });
      await repository.cancelSeat({ eventId, userId: userId!, message, at });
      await expect(
        repository.cancelSeat({ eventId, userId: userId!, message, at }),
      ).resolves.toBe('NO_SEAT');
    });

    it('keeps the seat of an event that started after the service read it', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      await repository.createApproved({ eventId, userId: userId!, at });
      await prisma.event.update({
        where: { id: eventId },
        data: { startAt: new Date('2029-12-31T09:00:00Z') },
      });

      await expect(
        repository.cancelSeat({ eventId, userId: userId!, message, at }),
      ).resolves.toBe('EVENT_STARTED');
      await expect(repository.getSeatStatus(eventId, userId!)).resolves.toBe(
        'APPROVED',
      );
    });
  });

  describe('rejectPending', () => {
    it('rejects the waiting request once, with the message', async () => {
      const {
        eventId,
        userIds: [userId],
      } = await eventWith(1, 1);
      const { id: requestId } = await prisma.participationRequest.create({
        data: { eventId, userId: userId! },
      });

      await expect(
        repository.rejectPending({ eventId, requestId, message: 'Plno', at }),
      ).resolves.toMatchObject({
        status: 'REJECTED',
        decidedAt: at,
        decisionMessage: 'Plno',
      });
      await expect(
        repository.rejectPending({ eventId, requestId, at }),
      ).resolves.toBeNull();
    });
  });

  describe('getParticipants', () => {
    const page = { limit: 20, offset: 0 };

    it('lists every seat, with the message of its request when there is one', async () => {
      const {
        eventId,
        userIds: [viaRequest, withoutRequest],
      } = await eventWith(4, 2);
      await prisma.participationRequest.create({
        data: {
          eventId,
          userId: viaRequest!,
          status: 'APPROVED',
          message: 'Beru hokejku',
          decidedAt: at,
        },
      });
      await prisma.participation.create({
        data: { eventId, userId: viaRequest!, status: 'APPROVED' },
      });
      await prisma.participation.create({
        data: { eventId, userId: withoutRequest!, status: 'APPROVED' },
      });

      const result = await repository.getParticipants(
        eventId,
        'APPROVED',
        page,
      );

      expect(result.total).toBe(2);
      expect(result.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            status: 'APPROVED',
            message: 'Beru hokejku',
            asksAgain: false,
          }),
          expect.objectContaining({ status: 'APPROVED', message: null }),
        ]),
      );
    });

    // A seat given back, with or without a request behind it.
    it('lists the people who gave their seat back, with their words', async () => {
      const {
        eventId,
        userIds: [quiet, asking, staying],
      } = await eventWith(4, 3);
      for (const userId of [quiet!, asking!, staying!]) {
        await repository.createApproved({ eventId, userId, at });
      }
      await repository.cancelSeat({
        eventId,
        userId: quiet!,
        message: 'Onemocněl jsem, promiňte.',
        at,
      });
      const later = new Date(at.getTime() + 60_000);
      await repository.cancelSeat({
        eventId,
        userId: asking!,
        message: 'Nakonec nemůžu, sorry.',
        at: later,
      });
      await prisma.participationRequest.create({
        data: { eventId, userId: asking!, message: 'Přece jen můžu' },
      });

      const result = await repository.getParticipants(
        eventId,
        'CANCELLED',
        page,
      );

      expect(result.total).toBe(2);
      expect(result.items).toEqual([
        expect.objectContaining({
          status: 'CANCELLED',
          userId: asking,
          message: 'Nakonec nemůžu, sorry.',
          changedAt: later,
          asksAgain: true,
        }),
        expect.objectContaining({
          status: 'CANCELLED',
          userId: quiet,
          message: 'Onemocněl jsem, promiňte.',
          changedAt: at,
          asksAgain: false,
        }),
      ]);
      await expect(
        repository.getParticipants(eventId, 'APPROVED', page),
      ).resolves.toMatchObject({ total: 1 });
    });
  });

  describe('getDecidedRequests', () => {
    const page = { limit: 20, offset: 0 };
    const minutes = (n: number): Date => new Date(at.getTime() + n * 60_000);

    it('lists the rejected, latest first', async () => {
      const {
        eventId,
        userIds: [first, second],
      } = await eventWith(4, 2);
      await prisma.participationRequest.createMany({
        data: [
          {
            id: `test-${random()}`,
            eventId,
            userId: first!,
            status: 'REJECTED',
            decidedAt: minutes(1),
          },
          {
            id: `test-${random()}`,
            eventId,
            userId: second!,
            status: 'REJECTED',
            decidedAt: minutes(2),
          },
        ],
      });

      const result = await repository.getDecidedRequests(
        eventId,
        'REJECTED',
        page,
      );

      expect(result.total).toBe(2);
      expect(result.items.map((item) => item.changedAt)).toEqual([
        minutes(2),
        minutes(1),
      ]);
    });

    it('lists a person who withdrew once, and not after they asked again', async () => {
      const {
        eventId,
        userIds: [twice, askedAgain],
      } = await eventWith(4, 2);
      const withdrawn = (
        userId: string,
        n: number,
      ): Prisma.ParticipationRequestCreateManyInput => ({
        id: `test-${random()}`,
        eventId,
        userId,
        status: 'WITHDRAWN' as const,
        decidedAt: minutes(n),
      });
      await prisma.participationRequest.createMany({
        data: [
          withdrawn(twice!, 1),
          withdrawn(twice!, 3),
          withdrawn(askedAgain!, 2),
          { id: `test-${random()}`, eventId, userId: askedAgain! },
        ],
      });

      const result = await repository.getDecidedRequests(
        eventId,
        'WITHDRAWN',
        page,
      );

      expect(result.total).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toMatchObject({
        status: 'WITHDRAWN',
        changedAt: minutes(3),
      });
    });
  });
});
