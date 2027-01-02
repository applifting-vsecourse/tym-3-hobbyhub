// Which events "Moje akce" lists, against a real PostgreSQL, because SQL does
// all the sorting out. Like the schema specs it only runs on request:
//   DB_TESTS=1 pnpm backend test my-events.repository
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  ApprovalMode,
  EventStatus,
  VenueType,
} from '@/generated/prisma/client';
import { MyEventsPeriod } from '@/modules/my-events/domain/my-events';
import { MyEventsRepository } from './my-events.repository';

// ADR-0022: hidden means since when and why (CHECK event_hidden_all_or_nothing).
const HIDDEN = {
  isHidden: true,
  hiddenAt: new Date('2030-01-01T00:00:00Z'),
  hiddenReason: 'Skryto správcem v testu.',
} as const;

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('MyEventsRepository', () => {
  const prisma = new PrismaService();
  const repository = new MyEventsRepository(prisma);
  const now = new Date('2029-12-31T10:00:00Z');
  const created = {
    eventIds: [] as string[],
    userIds: [] as string[],
    categoryIds: [] as string[],
  };

  afterEach(async () => {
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

  const aUser = async (): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: 'Test',
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    created.userIds.push(user.id);
    return user.id;
  };

  const anActivity = async (): Promise<string> => {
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
    return activity.id;
  };

  const anEvent = async (
    organizerId: string,
    activityId: string,
    day: number,
    extra: Record<string, unknown> = {},
  ): Promise<string> => {
    const start = new Date(Date.UTC(2030, 0, day, 18));
    const event = await prisma.event.create({
      data: {
        title: `Test ${day}`,
        description: 'Test',
        status: EventStatus.PUBLISHED,
        approvalMode: ApprovalMode.MANUAL,
        venueType: VenueType.PLACE,
        startAt: start,
        endAt: new Date(start.getTime() + 2 * 3600 * 1000),
        minParticipants: 2,
        maxParticipants: 4,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId,
        organizerId,
        ...extra,
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  const page = { limit: 10, offset: 0 };
  // Days of December 2029, before `now`: events that are over.
  const past = (day: number): Record<string, Date> => {
    const start = new Date(Date.UTC(2029, 11, day, 18));
    return {
      startAt: start,
      endAt: new Date(start.getTime() + 2 * 3600 * 1000),
    };
  };
  const list = async (
    userId: string,
    period: MyEventsPeriod,
    options: Parameters<MyEventsRepository['getPage']>[4] = {},
  ): Promise<string[]> => {
    const { items, total } = await repository.getPage(
      userId,
      period,
      now,
      page,
      options,
    );
    expect(total).toBe(items.length);
    return items.map(({ eventId }) => eventId);
  };
  const decided = { decidedAt: now };

  it('puts what the person organizes and what they signed up for in one list, soonest first', async () => {
    const [me, other] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const hosted = await anEvent(me, activityId, 20);
    const coHosted = await anEvent(other, activityId, 5, {
      coOrganizers: { connect: { id: me } },
    });
    const [approved, byRequest, substitute, pending] = [
      await anEvent(other, activityId, 6),
      await anEvent(other, activityId, 7),
      await anEvent(other, activityId, 8),
      await anEvent(other, activityId, 9),
    ];
    await anEvent(other, activityId, 10);
    await prisma.participation.createMany({
      data: [
        { eventId: approved, userId: me, status: 'APPROVED' },
        {
          eventId: substitute,
          userId: me,
          status: 'WAITLISTED',
          waitlistPosition: 1,
        },
        // A seat on an own event does not list it twice.
        { eventId: hosted, userId: me, status: 'APPROVED' },
      ],
    });
    await prisma.participationRequest.createMany({
      data: [
        { eventId: pending, userId: me },
        // ADR-0003: an approved request without a seat row is the seat.
        { eventId: byRequest, userId: me, status: 'APPROVED', ...decided },
      ],
    });

    const result = await repository.getPage(me, 'ahead', now, page);

    expect(result.total).toBe(6);
    expect(
      result.items.map(({ eventId, isHost }) => [eventId, isHost]),
    ).toEqual([
      [coHosted, true],
      [approved, false],
      [byRequest, false],
      [substitute, false],
      [pending, false],
      [hosted, true],
    ]);
    await expect(list(me, 'past')).resolves.toEqual([]);
  });

  // What nobody waits for any more never stands among what is ahead.
  it('keeps the rest apart, latest first', async () => {
    const [me, other] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const ahead = await anEvent(me, activityId, 3);
    const running = await anEvent(me, activityId, 1, {
      startAt: new Date('2029-12-31T09:00:00Z'),
      endAt: new Date('2029-12-31T11:00:00Z'),
    });
    const rejected = await anEvent(other, activityId, 15);
    const signedOff = await anEvent(other, activityId, 12);
    const calledOff = await anEvent(other, activityId, 10, {
      status: EventStatus.CANCELLED,
    });
    const ownCalledOff = await anEvent(me, activityId, 9, {
      status: EventStatus.CANCELLED,
    });
    const over = await anEvent(other, activityId, 1, past(30));
    const finished = await anEvent(me, activityId, 1, {
      ...past(20),
      status: EventStatus.FINISHED,
    });
    await anEvent(me, activityId, 8, { status: EventStatus.DRAFT });
    await prisma.participationRequest.createMany({
      data: [
        { eventId: rejected, userId: me, status: 'REJECTED', ...decided },
        { eventId: signedOff, userId: me, status: 'APPROVED', ...decided },
        { eventId: calledOff, userId: me },
      ],
    });
    await prisma.participation.createMany({
      data: [
        { eventId: signedOff, userId: me, status: 'CANCELLED' },
        { eventId: over, userId: me, status: 'APPROVED' },
      ],
    });

    await expect(list(me, 'ahead')).resolves.toEqual([running, ahead]);
    const history = await repository.getPage(me, 'past', now, page);
    expect(history.total).toBe(6);
    expect(history.items).toEqual([
      { eventId: rejected, isHost: false, isCancelled: false },
      { eventId: signedOff, isHost: false, isCancelled: false },
      { eventId: calledOff, isHost: false, isCancelled: true },
      { eventId: ownCalledOff, isHost: true, isCancelled: true },
      { eventId: over, isHost: false, isCancelled: false },
      { eventId: finished, isHost: true, isCancelled: false },
    ]);
  });

  it('keeps the order across pages and counts them all', async () => {
    const [me, other] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const expected = [
      await anEvent(me, activityId, 3),
      await anEvent(other, activityId, 5),
      await anEvent(me, activityId, 9),
    ];
    await prisma.participation.create({
      data: { eventId: expected[1]!, userId: me, status: 'APPROVED' },
    });

    const pages = await Promise.all(
      [0, 1, 2].map((offset) =>
        repository.getPage(me, 'ahead', now, { limit: 1, offset }),
      ),
    );

    expect(
      pages.flatMap(({ items }) => items.map((row) => row.eventId)),
    ).toEqual(expected);
    expect(pages.map(({ total }) => total)).toEqual([3, 3, 3]);
  });

  it('narrows the history by the filter of the event list, the side and the private ones', async () => {
    const [me, other] = [await aUser(), await aUser()];
    const [florbal, chess] = [await anActivity(), await anActivity()];
    const match = await anEvent(me, florbal, 1, {
      ...past(10),
      title: 'Večerní florbal',
      locationCity: 'Brno',
    });
    const secret = await anEvent(me, chess, 1, {
      ...past(9),
      visibility: 'PRIVATE',
    });
    const joined = await anEvent(other, chess, 1, past(8));
    await prisma.participation.create({
      data: { eventId: joined, userId: me, status: 'APPROVED' },
    });
    const none = { activityIds: [] };

    await expect(
      list(me, 'past', {
        filter: {
          activityIds: [florbal],
          search: 'vecerni',
          location: 'brno',
          dateFrom: '2029-12-05',
          dateTo: '2029-12-15',
        },
      }),
    ).resolves.toEqual([match]);
    await expect(
      list(me, 'past', { filter: { ...none, role: 'HOST' } }),
    ).resolves.toEqual([match, secret]);
    await expect(
      list(me, 'past', { filter: { ...none, role: 'GUEST' } }),
    ).resolves.toEqual([joined]);
    await expect(
      list(me, 'past', { filter: { ...none, onlyPrivate: true } }),
    ).resolves.toEqual([secret]);
  });

  // ADR-0022: the organizer still has the event an administrator hid; for
  // everyone else it does not exist.
  it('keeps a hidden event only for its organizer', async () => {
    const [me, guest] = [await aUser(), await aUser()];
    const hidden = await anEvent(me, await anActivity(), 5, HIDDEN);
    await prisma.participation.create({
      data: { eventId: hidden, userId: guest, status: 'APPROVED' },
    });

    await expect(list(me, 'ahead')).resolves.toEqual([hidden]);
    await expect(list(guest, 'ahead')).resolves.toEqual([]);
    await expect(list(guest, 'past')).resolves.toEqual([]);
  });

  it('leaves out the events of people hidden from the guest, never an own one', async () => {
    const [me, blocked] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const theirs = await anEvent(blocked, activityId, 5);
    const together = await anEvent(me, activityId, 6, {
      coOrganizers: { connect: { id: blocked } },
    });
    await prisma.participation.create({
      data: { eventId: theirs, userId: me, status: 'APPROVED' },
    });

    await expect(list(me, 'ahead')).resolves.toEqual([theirs, together]);
    await expect(
      list(me, 'ahead', { hiddenOrganizerIds: [blocked] }),
    ).resolves.toEqual([together]);
  });

  // ADR-0035: the list follows who may see the event, so a private or a
  // group-only one stays while the person is on it and goes with the access.
  it.each(['PRIVATE', 'GROUP_ONLY'])(
    'keeps a %s event only for its organizer and someone still on it',
    async (visibility) => {
      const [me, seated, pending, rejected, gone] = await Promise.all([
        aUser(),
        aUser(),
        aUser(),
        aUser(),
        aUser(),
      ]);
      const eventId = await anEvent(me, await anActivity(), 5, { visibility });
      await prisma.participation.createMany({
        data: [
          { eventId, userId: seated, status: 'APPROVED' },
          { eventId, userId: gone, status: 'CANCELLED' },
        ],
      });
      await prisma.participationRequest.createMany({
        data: [
          { eventId, userId: pending },
          { eventId, userId: rejected, status: 'REJECTED', ...decided },
        ],
      });

      for (const userId of [me, seated, pending]) {
        await expect(list(userId, 'ahead')).resolves.toEqual([eventId]);
      }
      for (const userId of [rejected, gone]) {
        await expect(list(userId, 'past')).resolves.toEqual([]);
      }
    },
  );

  it('finds the hosted events that have not started and are not hidden', async () => {
    const [me, other] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const later = await anEvent(me, activityId, 20);
    const sooner = await anEvent(other, activityId, 5, {
      coOrganizers: { connect: { id: me } },
    });
    await anEvent(me, activityId, 6, HIDDEN);
    await anEvent(me, activityId, 7, { status: EventStatus.CANCELLED });
    await anEvent(me, activityId, 1, {
      startAt: new Date('2029-12-31T09:00:00Z'),
      endAt: new Date('2029-12-31T11:00:00Z'),
    });
    await anEvent(other, activityId, 8);

    await expect(repository.getHostedNotStarted(me, now)).resolves.toEqual([
      sooner,
      later,
    ]);
  });

  it('finds what ended since then, of those who held a seat or organized', async () => {
    const [me, other] = [await aUser(), await aUser()];
    const activityId = await anActivity();
    const since = new Date('2029-12-24T10:00:00Z');
    const mine = await anEvent(me, activityId, 1, past(26));
    const attended = await anEvent(other, activityId, 1, {
      ...past(28),
      status: EventStatus.FINISHED,
    });
    const left = await anEvent(other, activityId, 1, past(27));
    const longAgo = await anEvent(me, activityId, 1, past(20));
    await anEvent(me, activityId, 1, {
      ...past(25),
      status: EventStatus.CANCELLED,
    });
    await prisma.participation.createMany({
      data: [
        { eventId: attended, userId: me, status: 'ATTENDED' },
        { eventId: left, userId: me, status: 'CANCELLED' },
      ],
    });

    const ended = await repository.getEndedSince(me, since, now);

    expect(ended).toEqual([attended, mine]);
    expect(ended).not.toContain(longAgo);
  });
});
