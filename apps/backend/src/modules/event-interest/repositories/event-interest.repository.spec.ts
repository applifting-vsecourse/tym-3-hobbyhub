// The "Uložené" list against a real PostgreSQL: the uniqueness that
// keeps a double tap to one row, and the SQL that leaves out what the person
// may no longer see. Like the schema specs it only runs on request:
//   DB_TESTS=1 pnpm backend test event-interest.repository
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  EventVisibility,
  Prisma,
  VenueType,
} from '@/generated/prisma/client';
import { EventRepository } from '@/modules/event/repositories/event.repository';
import { EventInterestRepository } from './event-interest.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('EventInterestRepository', () => {
  const prisma = new PrismaService();
  const repository = new EventInterestRepository(prisma);
  const now = new Date('2030-01-10T12:00:00Z');
  const page = { limit: 10, offset: 0 };
  const created = {
    eventIds: [] as string[],
    userIds: [] as string[],
    groupIds: [] as string[],
    categoryIds: [] as string[],
  };

  afterEach(async () => {
    // Events first (interests go with them), then groups, then people.
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
    await prisma.group.deleteMany({ where: { id: { in: created.groupIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: created.categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: created.categoryIds } },
    });
    created.eventIds = [];
    created.userIds = [];
    created.groupIds = [];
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
    override: Partial<Prisma.EventUncheckedCreateInput> & { day: number },
  ): Promise<string> => {
    const { day, ...data } = override;
    const startAt = new Date(Date.UTC(2030, 0, day, 18));
    const event = await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: EventStatus.PUBLISHED,
        venueType: VenueType.PLACE,
        startAt,
        endAt: new Date(startAt.getTime() + 2 * 3600 * 1000),
        minParticipants: 2,
        maxParticipants: 4,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId,
        organizerId,
        ...data,
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  // Without a limit unless a test says otherwise.
  const watch = (
    userId: string,
    eventId: string,
    options: Partial<Parameters<EventInterestRepository['watch']>[2]> = {},
  ): ReturnType<EventInterestRepository['watch']> =>
    repository.watch(userId, eventId, {
      limit: null,
      hiddenOrganizerIds: [],
      now,
      ...options,
    });

  const watchedBy = async (userId: string): Promise<string[]> => {
    const rows = await prisma.eventInterest.findMany({
      where: { userId, watchesFreeSpot: true },
      select: { eventId: true },
    });
    return rows.map(({ eventId }) => eventId).sort();
  };

  it('keeps one row when the same event is saved twice at once', async () => {
    const [organizer, me, activity] = await Promise.all([
      aUser(),
      aUser(),
      anActivity(),
    ]);
    const eventId = await anEvent(organizer, activity, { day: 20 });

    await Promise.all([
      repository.save(me, eventId),
      repository.save(me, eventId),
    ]);
    await repository.save(me, eventId);

    expect(await prisma.eventInterest.count({ where: { eventId } })).toBe(1);
    expect(await repository.getRow(me, eventId)).toEqual({
      isSaved: true,
      isWatching: false,
    });

    await repository.remove(me, eventId);
    await repository.remove(me, eventId);
    expect(await repository.getRow(me, eventId)).toEqual({
      isSaved: false,
      isWatching: false,
    });
  });

  // Watching is a column of the saved row.
  it('saves the event when watching starts, keeps it when it stops', async () => {
    const [organizer, me, activity] = await Promise.all([
      aUser(),
      aUser(),
      anActivity(),
    ]);
    const eventId = await anEvent(organizer, activity, { day: 20 });

    await Promise.all([watch(me, eventId), watch(me, eventId)]);
    expect(await prisma.eventInterest.count({ where: { eventId } })).toBe(1);
    expect(await repository.getRow(me, eventId)).toEqual({
      isSaved: true,
      isWatching: true,
    });
    expect((await repository.getPage(me, now, page)).items).toEqual([
      { eventId, watchesFreeSpot: true, hasFreedSpot: true },
    ]);

    await repository.unwatch(me, eventId);
    await repository.unwatch(me, eventId);
    expect(await repository.getRow(me, eventId)).toEqual({
      isSaved: true,
      isWatching: false,
    });

    // Saving again leaves the watching as it is; removing takes it along.
    await watch(me, eventId);
    await repository.save(me, eventId);
    expect(await repository.getRow(me, eventId)).toEqual({
      isSaved: true,
      isWatching: true,
    });
    await repository.remove(me, eventId);
    expect(await repository.getRow(me, eventId)).toEqual({
      isSaved: false,
      isWatching: false,
    });
  });

  describe('the limit of watched events', () => {
    const people = (): Promise<[string, string, string]> =>
      Promise.all([aUser(), aUser(), anActivity()]);

    it('lets one through of two started at once', async () => {
      const [organizer, me, activity] = await people();
      const first = await anEvent(organizer, activity, { day: 20 });
      const second = await anEvent(organizer, activity, { day: 21 });

      const results = await Promise.all([
        watch(me, first, { limit: 1 }),
        watch(me, second, { limit: 1 }),
      ]);

      expect(results.filter((result) => result === null)).toHaveLength(1);
      expect(await watchedBy(me)).toHaveLength(1);
    });

    it('names the watched event and leaves everything as it was', async () => {
      const [organizer, me, activity] = await people();
      const first = await anEvent(organizer, activity, {
        day: 20,
        title: 'Páteční basketbal',
      });
      const second = await anEvent(organizer, activity, { day: 21 });
      await watch(me, first, { limit: 1 });

      await expect(watch(me, second, { limit: 1 })).resolves.toEqual([
        {
          id: first,
          title: 'Páteční basketbal',
          startAt: expect.any(Date) as Date,
        },
      ]);
      expect(await watchedBy(me)).toEqual([first]);
      expect(await repository.getRow(me, second)).toEqual({
        isSaved: false,
        isWatching: false,
      });
      // Watching the same one again is not another one.
      await expect(watch(me, first, { limit: 1 })).resolves.toBeNull();
    });

    it('swaps the watched event, which stays saved', async () => {
      const [organizer, me, activity] = await people();
      const first = await anEvent(organizer, activity, { day: 20 });
      const second = await anEvent(organizer, activity, { day: 21 });
      await watch(me, first, { limit: 1 });

      await expect(
        watch(me, second, { limit: 1, insteadOf: first }),
      ).resolves.toBeNull();
      expect(await watchedBy(me)).toEqual([second]);
      expect(await repository.getRow(me, first)).toEqual({
        isSaved: true,
        isWatching: false,
      });
    });

    // Three left over from premium: giving one up is not enough for a new one.
    it('takes nothing away from someone over the limit, nor lets them add', async () => {
      const [organizer, me, activity] = await people();
      const events = [
        await anEvent(organizer, activity, { day: 20 }),
        await anEvent(organizer, activity, { day: 21 }),
        await anEvent(organizer, activity, { day: 22 }),
      ];
      const another = await anEvent(organizer, activity, { day: 23 });
      for (const eventId of events) await watch(me, eventId);

      const refused = await watch(me, another, {
        limit: 1,
        insteadOf: events[0],
      });

      expect(refused?.map(({ id }) => id)).toEqual(events);
      expect(await watchedBy(me)).toEqual([...events].sort());
    });

    it('does not count what can no longer get the person a seat', async () => {
      const [organizer, me, activity] = await people();
      const blocked = await aUser();
      const gone = [
        await anEvent(organizer, activity, { day: 5 }),
        await anEvent(organizer, activity, {
          day: 20,
          status: EventStatus.CANCELLED,
          cancelledAt: now,
        }),
        await anEvent(organizer, activity, {
          day: 20,
          isHidden: true,
          hiddenAt: now,
          hiddenReason: 'Skrytá akce v testu',
        }),
        await anEvent(organizer, activity, {
          day: 20,
          visibility: EventVisibility.PRIVATE,
        }),
        await anEvent(blocked, activity, { day: 20 }),
      ];
      for (const eventId of gone) await watch(me, eventId);
      const next = await anEvent(organizer, activity, { day: 21 });

      await expect(
        watch(me, next, { limit: 1, hiddenOrganizerIds: [blocked] }),
      ).resolves.toBeNull();
      // Six are watched, one of them counts.
      await expect(
        repository.countWatched(me, { hiddenOrganizerIds: [blocked], now }),
      ).resolves.toBe(1);
    });
  });

  // Whom the event module tells about a free seat: only who could
  // still ask for it. A waiting or rejected request (ADR-0013) leaves the
  // watcher out even if the flag stayed on.
  it('finds the people watching who have no seat and no request', async () => {
    const [organizer, watcher, seated, saver, waiting, rejected, activity] =
      await Promise.all([
        aUser(),
        aUser(),
        aUser(),
        aUser(),
        aUser(),
        aUser(),
        anActivity(),
      ]);
    const eventId = await anEvent(organizer, activity, { day: 20 });
    for (const userId of [watcher, seated, waiting, rejected]) {
      await watch(userId, eventId);
    }
    await repository.save(saver, eventId);
    await prisma.participation.create({
      data: { eventId, userId: seated, status: 'APPROVED' },
    });
    await prisma.participationRequest.createMany({
      data: [
        { eventId, userId: waiting, status: 'PENDING' },
        { eventId, userId: rejected, status: 'REJECTED', decidedAt: now },
      ],
    });

    await expect(
      new EventRepository(prisma).getFreeSpotWatcherIds(eventId),
    ).resolves.toEqual([watcher]);
  });

  it('leads with a freed seat, then the watched ones, then the soonest', async () => {
    const [organizer, me, activity] = await Promise.all([
      aUser(),
      aUser(),
      anActivity(),
    ]);
    const full = { externalOccupiedSpots: 4 };
    const later = await anEvent(organizer, activity, { day: 25 });
    const sooner = await anEvent(organizer, activity, { day: 15 });
    const watched = await anEvent(organizer, activity, { day: 26, ...full });
    const freed = await anEvent(organizer, activity, { day: 27 });
    for (const eventId of [later, sooner]) await repository.save(me, eventId);
    for (const eventId of [watched, freed]) await watch(me, eventId);
    // Someone else's list is not mine.
    await repository.save(await aUser(), later);

    const result = await repository.getPage(me, now, page);

    expect(result).toEqual({
      items: [
        { eventId: freed, watchesFreeSpot: true, hasFreedSpot: true },
        { eventId: watched, watchesFreeSpot: true, hasFreedSpot: false },
        { eventId: sooner, watchesFreeSpot: false, hasFreedSpot: false },
        { eventId: later, watchesFreeSpot: false, hasFreedSpot: false },
      ],
      total: 4,
    });
  });

  // Neither the row nor its place on the list may tell them before the others.
  it('keeps a freed seat to itself while others have a head start', async () => {
    const [organizer, me, activity] = await Promise.all([
      aUser(),
      aUser(),
      anActivity(),
    ]);
    const dueAt = new Date(now.getTime() + 60_000);
    const full = await anEvent(organizer, activity, {
      day: 15,
      externalOccupiedSpots: 4,
    });
    const freed = await anEvent(organizer, activity, { day: 27 });
    for (const eventId of [full, freed]) await watch(me, eventId);
    const listed = async (at: Date): Promise<[string, boolean][]> => {
      const { items } = await repository.getPage(me, at, page);
      return items.map((row) => [row.eventId, row.hasFreedSpot]);
    };
    const tellFirst = (skippedUserIds: string[]): Promise<unknown> =>
      prisma.freeSpotNotice.upsert({
        where: { eventId: freed },
        create: { eventId: freed, dueAt, skippedUserIds },
        update: { skippedUserIds },
      });

    await tellFirst([]);
    await expect(listed(now)).resolves.toEqual([
      [full, false],
      [freed, false],
    ]);
    await expect(listed(dueAt)).resolves.toEqual([
      [freed, true],
      [full, false],
    ]);

    await tellFirst([me]);
    await expect(listed(now)).resolves.toEqual([
      [freed, true],
      [full, false],
    ]);
  });

  // ADR-0064: the list is what the person still decides about.
  it('leaves out what is over, called off, or has an answer, and keeps the rows', async () => {
    const [organizer, me, activity] = await Promise.all([
      aUser(),
      aUser(),
      anActivity(),
    ]);
    const open = await anEvent(organizer, activity, { day: 15 });
    const left = await anEvent(organizer, activity, { day: 16 });
    const going = await anEvent(organizer, activity, { day: 17 });
    const substitute = await anEvent(organizer, activity, { day: 18 });
    const waiting = await anEvent(organizer, activity, { day: 19 });
    const rejected = await anEvent(organizer, activity, { day: 20 });
    const byRequest = await anEvent(organizer, activity, { day: 21 });
    const gone = [
      await anEvent(organizer, activity, { day: 5 }),
      await anEvent(organizer, activity, {
        day: 1,
        status: EventStatus.FINISHED,
      }),
      await anEvent(organizer, activity, {
        day: 22,
        status: EventStatus.CANCELLED,
        cancelledAt: now,
      }),
      await anEvent(organizer, activity, {
        day: 23,
        status: EventStatus.DRAFT,
      }),
    ];
    const all = [
      open,
      left,
      going,
      substitute,
      waiting,
      rejected,
      byRequest,
      ...gone,
    ];
    for (const eventId of all) await repository.save(me, eventId);
    await prisma.participation.createMany({
      data: [
        { eventId: left, userId: me, status: 'CANCELLED' },
        { eventId: going, userId: me, status: 'APPROVED' },
        {
          eventId: substitute,
          userId: me,
          status: 'WAITLISTED',
          waitlistPosition: 1,
        },
      ],
    });
    const decided = { decidedAt: now };
    await prisma.participationRequest.createMany({
      data: [
        { eventId: left, userId: me, status: 'APPROVED', ...decided },
        { eventId: waiting, userId: me },
        { eventId: rejected, userId: me, status: 'REJECTED', ...decided },
        { eventId: byRequest, userId: me, status: 'APPROVED', ...decided },
      ],
    });

    const result = await repository.getPage(me, now, page);

    // Who signed off decides again.
    expect(result.items.map(({ eventId }) => eventId)).toEqual([open, left]);
    expect(result.total).toBe(2);
    expect(await prisma.eventInterest.count({ where: { userId: me } })).toBe(
      all.length,
    );
  });

  it('leaves out, also from the total, what the person may no longer see', async () => {
    const [organizer, blocked, me, activity] = await Promise.all([
      aUser(),
      aUser(),
      aUser(),
      anActivity(),
    ]);
    const group = await prisma.group.create({
      data: { name: 'Test', description: 'Test', activityId: activity },
    });
    created.groupIds.push(group.id);
    const visible = await anEvent(organizer, activity, { day: 15 });
    const hidden = await anEvent(organizer, activity, {
      day: 16,
      isHidden: true,
      hiddenAt: now,
      hiddenReason: 'Skryto správcem v testu.',
    });
    const groupOnly = await anEvent(organizer, activity, {
      day: 17,
      visibility: EventVisibility.GROUP_ONLY,
      groupId: group.id,
    });
    const ofBlocked = await anEvent(blocked, activity, { day: 18 });
    for (const eventId of [visible, hidden, groupOnly, ofBlocked])
      await repository.save(me, eventId);

    const outside = await repository.getPage(me, now, page, [blocked]);
    expect(outside).toEqual({
      items: [
        { eventId: visible, watchesFreeSpot: false, hasFreedSpot: false },
      ],
      total: 1,
    });

    // Back in the group, the group-only event is back on the list: the row
    // stayed.
    await prisma.groupMembership.create({
      data: { groupId: group.id, userId: me },
    });
    const member = await repository.getPage(me, now, page, [blocked]);
    expect(member.items.map((item) => item.eventId)).toEqual([
      visible,
      groupOnly,
    ]);
    expect(member.total).toBe(2);
  });
});
