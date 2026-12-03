// #298, ADR-0034: topping an event against a real PostgreSQL: the order of
// the lists, which lives in SQL, and the promotions of a month spent at most
// once under the lock. On request:
//   DB_TESTS=1 pnpm backend test event-promotion.spec
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EventStatus, Prisma, VenueType } from '@/generated/prisma/client';
import { PROMOTIONS_PER_MONTH } from './domain/event-promotion';
import { EventRepository } from './repositories/event.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('topping an event in the database (#298)', () => {
  const prisma = new PrismaService();
  const repository = new EventRepository(prisma);
  const now = new Date('2029-12-31T00:00:00Z');
  const month = {
    start: new Date('2029-12-20T00:00:00Z'),
    end: new Date('2030-01-20T00:00:00Z'),
  };
  const created = {
    eventIds: [] as string[],
    activityIds: [] as string[],
    categoryIds: [] as string[],
    userIds: [] as string[],
  };

  afterEach(async () => {
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
    await prisma.activity.deleteMany({
      where: { id: { in: created.activityIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: created.categoryIds } },
    });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    for (const ids of Object.values(created)) ids.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const random = (): string => Math.random().toString(36).slice(2);

  // An organizer, an activity of their own and a city no other event is in,
  // so the lists below only see these events.
  const aScene = async (): Promise<{
    userId: string;
    activityId: string;
    city: string;
    mark: string;
  }> => {
    const suffix = random();
    const user = await prisma.user.create({
      data: {
        id: `test-${suffix}`,
        name: `Test ${suffix}`,
        email: `test-${suffix}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    created.userIds.push(user.id);
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${suffix}`,
        icon: `cat-${suffix}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    created.categoryIds.push(category.id);
    const activity = await prisma.activity.create({
      data: {
        name: `Tenis ${suffix}`,
        icon: 'tenis',
        categoryId: category.id,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
      },
    });
    created.activityIds.push(activity.id);
    return {
      userId: user.id,
      activityId: activity.id,
      city: `Město ${suffix}`,
      mark: `zqxtop${suffix}`,
    };
  };

  type Scene = Awaited<ReturnType<typeof aScene>>;

  // Events on 1, 2, 3 … January 2030, in that order.
  const anEvent = async (
    scene: Scene,
    day: number,
    override: Partial<Prisma.EventUncheckedCreateInput> = {},
  ): Promise<string> => {
    const start = new Date(`2030-01-${String(day).padStart(2, '0')}T18:00:00Z`);
    const event = await prisma.event.create({
      data: {
        title: `${scene.mark} akce ${day}`,
        description: 'Test',
        status: EventStatus.PUBLISHED,
        venueType: VenueType.PLACE,
        isAddressPublic: true,
        startAt: start,
        endAt: new Date(start.getTime() + 2 * 3600 * 1000),
        minParticipants: 4,
        maxParticipants: 8,
        locationStreet: 'Ulice 1',
        locationCity: scene.city,
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        locationLatitude: 50.08,
        locationLongitude: 14.42,
        activityId: scene.activityId,
        organizerId: scene.userId,
        ...override,
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  const promote = (
    scene: Scene,
    eventId: string,
    at = now,
  ): ReturnType<EventRepository['promoteEvent']> =>
    repository.promoteEvent(eventId, scene.userId, month, at);

  describe('the order of the lists', () => {
    it('puts topped events first in the list, each part soonest first', async () => {
      const scene = await aScene();
      const [first, second, third, fourth] = [
        await anEvent(scene, 1),
        await anEvent(scene, 2),
        await anEvent(scene, 3),
        await anEvent(scene, 4),
      ];
      await promote(scene, fourth);
      await promote(scene, second);

      const page = await repository.getUpcomingPublicEvents(
        now,
        { limit: 10, offset: 0 },
        { activityIds: [], search: scene.mark },
      );

      expect(page.items.map((item) => item.id)).toEqual([
        second,
        fourth,
        first,
        third,
      ]);
      expect(page.items.map((item) => item.isPromoted)).toEqual([
        true,
        true,
        false,
        false,
      ]);
    });

    it('keeps the order by distance when sorted by it', async () => {
      const scene = await aScene();
      const near = await anEvent(scene, 2);
      const far = await anEvent(scene, 1, {
        locationLatitude: 49.19,
        locationLongitude: 16.6,
      });
      await promote(scene, far);

      const page = await repository.getUpcomingPublicEvents(
        now,
        { limit: 10, offset: 0 },
        {
          activityIds: [],
          search: scene.mark,
          near: { latitude: 50.08, longitude: 14.42 },
        },
      );

      expect(page.items.map((item) => item.id)).toEqual([near, far]);
      // Still says so: paid promotion is always marked.
      expect(page.items[1].isPromoted).toBe(true);
    });

    it('stops putting an event first once it has started', async () => {
      const scene = await aScene();
      const started = await anEvent(scene, 1, {
        // Started an hour ago, still on: the public list keeps it.
        startAt: new Date('2029-12-30T23:00:00Z'),
        endAt: new Date('2029-12-31T03:00:00Z'),
      });
      const later = await anEvent(scene, 2);
      await prisma.eventPromotion.create({
        data: {
          eventId: started,
          userId: scene.userId,
          createdAt: month.start,
        },
      });

      const page = await repository.getUpcomingPublicEvents(
        now,
        { limit: 10, offset: 0 },
        { activityIds: [], search: scene.mark },
      );

      expect(page.items.map((item) => [item.id, item.isPromoted])).toEqual([
        [started, false],
        [later, false],
      ]);
    });

    it('puts topped events first in the rows of the landing page but "V okolí"', async () => {
      const scene = await aScene();
      const soon = await anEvent(scene, 1);
      const topped = await anEvent(scene, 2, {
        locationLatitude: 49.19,
        locationLongitude: 16.6,
      });
      await promote(scene, topped);
      const row = (
        selection: object,
      ): ReturnType<EventRepository['getLandingEventIds']> =>
        repository.getLandingEventIds(
          now,
          { limit: 10, city: scene.city, ...selection } as never,
          [],
        );

      await expect(row({ order: 'soonest' })).resolves.toEqual([topped, soon]);
      await expect(row({ order: 'top' })).resolves.toEqual([topped, soon]);
      await expect(
        row({
          order: 'nearest',
          around: { latitude: 50.08, longitude: 14.42, radiusKm: 500 },
        }),
      ).resolves.toEqual([soon, topped]);
    });

    it('puts topped similar events first within their group', async () => {
      const scene = await aScene();
      const viewed = await anEvent(scene, 1);
      const sameCity = await anEvent(scene, 2);
      const sameCityTopped = await anEvent(scene, 3);
      const elsewhereTopped = await anEvent(scene, 4, {
        locationCity: `${scene.city} jinde`,
      });
      await promote(scene, sameCityTopped);
      await promote(scene, elsewhereTopped);

      const similar = await repository.getSimilarEvents(viewed, now);

      expect(similar.map((item) => item.id)).toEqual([
        sameCityTopped,
        sameCity,
        elsewhereTopped,
      ]);
    });
  });

  describe('promoteEvent', () => {
    it('tops an event once, counted in the month', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1);

      await expect(promote(scene, eventId)).resolves.toEqual({ ok: true });
      await expect(promote(scene, eventId)).resolves.toEqual({
        ok: false,
        violation: 'ALREADY_PROMOTED',
      });
      await expect(
        repository.countPromotions(scene.userId, month),
      ).resolves.toBe(1);
      await expect(
        repository.getPromotedEvents(scene.userId, now),
      ).resolves.toMatchObject([{ id: eventId, isPromoted: true }]);
    });

    it('spends no more than the month gives, even all at once', async () => {
      const scene = await aScene();
      const eventIds: string[] = [];
      for (let day = 1; day <= PROMOTIONS_PER_MONTH + 2; day++) {
        eventIds.push(await anEvent(scene, day));
      }

      const results = await Promise.all(
        eventIds.map((eventId) => promote(scene, eventId)),
      );

      expect(results.filter((result) => result.ok)).toHaveLength(
        PROMOTIONS_PER_MONTH,
      );
      expect(results.filter((result) => !result.ok)).toEqual([
        { ok: false, violation: 'NO_PROMOTION_LEFT' },
        { ok: false, violation: 'NO_PROMOTION_LEFT' },
      ]);
    });

    it('does not count a promotion of an earlier month', async () => {
      const scene = await aScene();
      const earlier = await anEvent(scene, 1);
      await prisma.eventPromotion.create({
        data: {
          eventId: earlier,
          userId: scene.userId,
          createdAt: new Date('2029-12-01T00:00:00Z'),
        },
      });

      await expect(
        repository.countPromotions(scene.userId, month),
      ).resolves.toBe(0);
    });

    it('refuses an event cancelled meanwhile', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1, {
        status: EventStatus.CANCELLED,
      });

      await expect(promote(scene, eventId)).resolves.toEqual({
        ok: false,
        violation: 'EVENT_NOT_PROMOTABLE',
      });
    });

    it('names who topped it, for the administration', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1);
      await promote(scene, eventId);

      const detail = await repository.getAdministrationDetail(eventId);

      expect(detail?.promotion).toEqual({
        promotedAt: now,
        promotedBy: { id: scene.userId, name: expect.any(String) },
        // Measured against the real clock: the event is in 2030.
        isActive: true,
      });
    });
  });
});
