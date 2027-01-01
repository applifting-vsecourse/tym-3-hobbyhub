// ADR-0037: topping an event against a real PostgreSQL: the order of
// the lists, which lives in SQL, and the toppings of a month spent at most
// once under the lock. On request:
//   DB_TESTS=1 pnpm backend test event-topping.spec
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EventStatus, Prisma, VenueType } from '@/generated/prisma/client';
import { TOPPINGS_PER_MONTH } from './domain/event-topping';
import { EventAdministrationRepository } from './repositories/event-administration.repository';
import { EventLandingRepository } from './repositories/event-landing.repository';
import { EventListRepository } from './repositories/event-list.repository';
import { EventToppingRepository } from './repositories/event-topping.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('topping an event in the database', () => {
  const prisma = new PrismaService();
  const repository = new EventListRepository(prisma);
  const landing = new EventLandingRepository(prisma);
  const administration = new EventAdministrationRepository(prisma);
  const toppings = new EventToppingRepository(prisma);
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
    // A payment outlives its user (ADR-0036), so it goes first; left
    // behind, a refund due would show to other suites.
    await prisma.payment.deleteMany({
      where: { userId: { in: created.userIds } },
    });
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
    // Premium for the whole month, read when a paid topping is decided.
    await prisma.subscription.create({
      data: {
        userId: user.id,
        status: 'ACTIVE',
        currentPeriodStart: month.start,
        currentPeriodEnd: month.end,
      },
    });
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

  const top = (
    scene: Scene,
    eventId: string,
    at = now,
  ): ReturnType<EventToppingRepository['topEvent']> =>
    toppings.topEvent(eventId, scene.userId, month, at);

  describe('the order of the lists', () => {
    it('puts topped events first in the list, each part soonest first', async () => {
      const scene = await aScene();
      const [first, second, third, fourth] = [
        await anEvent(scene, 1),
        await anEvent(scene, 2),
        await anEvent(scene, 3),
        await anEvent(scene, 4),
      ];
      await top(scene, fourth);
      await top(scene, second);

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
      expect(page.items.map((item) => item.isTopped)).toEqual([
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
      await top(scene, far);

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
      // Still says so: paid topping is always marked.
      expect(page.items[1].isTopped).toBe(true);
    });

    it('stops putting an event first once it has started', async () => {
      const scene = await aScene();
      const started = await anEvent(scene, 1, {
        // Started an hour ago, still on: the public list keeps it.
        startAt: new Date('2029-12-30T23:00:00Z'),
        endAt: new Date('2029-12-31T03:00:00Z'),
      });
      const later = await anEvent(scene, 2);
      await prisma.eventTopping.create({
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

      expect(page.items.map((item) => [item.id, item.isTopped])).toEqual([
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
      await top(scene, topped);
      const row = (
        selection: object,
      ): ReturnType<EventLandingRepository['getLandingEventIds']> =>
        landing.getLandingEventIds(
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
      await top(scene, sameCityTopped);
      await top(scene, elsewhereTopped);

      const similar = await repository.getSimilarEvents(viewed, now);

      expect(similar.map((item) => item.id)).toEqual([
        sameCityTopped,
        sameCity,
        elsewhereTopped,
      ]);
    });
  });

  describe('topEvent', () => {
    it('tops an event once, counted in the month', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1);

      await expect(top(scene, eventId)).resolves.toEqual({ ok: true });
      await expect(top(scene, eventId)).resolves.toEqual({
        ok: false,
        violation: 'ALREADY_TOPPED',
      });
      await expect(toppings.countToppings(scene.userId, month)).resolves.toBe(
        1,
      );
      await expect(
        toppings.getToppedEvents(scene.userId, now),
      ).resolves.toMatchObject([{ id: eventId, isTopped: true }]);
    });

    it('spends no more than the month gives, even all at once', async () => {
      const scene = await aScene();
      const eventIds: string[] = [];
      for (let day = 1; day <= TOPPINGS_PER_MONTH + 2; day++) {
        eventIds.push(await anEvent(scene, day));
      }

      const results = await Promise.all(
        eventIds.map((eventId) => top(scene, eventId)),
      );

      expect(results.filter((result) => result.ok)).toHaveLength(
        TOPPINGS_PER_MONTH,
      );
      expect(results.filter((result) => !result.ok)).toEqual([
        { ok: false, violation: 'NO_TOPPING_LEFT' },
        { ok: false, violation: 'NO_TOPPING_LEFT' },
      ]);
    });

    it('does not count a topping of an earlier month', async () => {
      const scene = await aScene();
      const earlier = await anEvent(scene, 1);
      await prisma.eventTopping.create({
        data: {
          eventId: earlier,
          userId: scene.userId,
          createdAt: new Date('2029-12-01T00:00:00Z'),
        },
      });

      await expect(toppings.countToppings(scene.userId, month)).resolves.toBe(
        0,
      );
    });

    it('refuses an event cancelled meanwhile', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1, {
        status: EventStatus.CANCELLED,
      });

      await expect(top(scene, eventId)).resolves.toEqual({
        ok: false,
        violation: 'EVENT_NOT_TOPPABLE',
      });
    });

    it('names who topped it, for the administration', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1);
      await top(scene, eventId);

      const detail = await administration.getAdministrationDetail(eventId, now);

      expect(detail?.topping).toEqual({
        toppedAt: now,
        toppedBy: { id: scene.userId, name: expect.any(String) },
        isActive: true,
        isPaid: false,
      });
    });
  });

  // ADR-0038: a topping paid for over the monthly limit, decided with
  // the topping in one transaction.
  describe('paying for a topping', () => {
    const aPayment = async (scene: Scene, eventId: string): Promise<string> =>
      (
        await toppings.createToppingPayment({
          userId: scene.userId,
          eventId,
          amount: 2900,
          currency: 'CZK',
        })
      ).id;
    const paid = { outcome: 'SUCCEEDED' as const, gatewayPaymentId: 'gp1' };
    const decide = (
      scene: Scene,
      paymentId: string,
      decision: {
        outcome: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
        gatewayPaymentId: string | null;
      } = paid,
    ): ReturnType<EventToppingRepository['decideToppingPayment']> =>
      toppings.decideToppingPayment({
        paymentId,
        userId: scene.userId,
        decision: { ...decision, cardLast4: '4242' },
        now,
      });
    // Premium is read with the decision; every scene has it for the month.
    const endPremium = async (scene: Scene): Promise<void> => {
      await prisma.subscription.update({
        where: { userId: scene.userId },
        data: { currentPeriodEnd: now },
      });
    };
    const statusOf = async (paymentId: string): Promise<string> =>
      (await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } }))
        .status;

    it('tops the event with the payment, which the monthly limit does not count', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 5);
      const paymentId = await aPayment(scene, eventId);

      await expect(decide(scene, paymentId)).resolves.toBe('TOPPED');

      expect(await statusOf(paymentId)).toBe('SUCCEEDED');
      expect(
        await prisma.eventTopping.findUnique({ where: { eventId } }),
      ).toMatchObject({ userId: scene.userId, paymentId });
      await expect(toppings.countToppings(scene.userId, month)).resolves.toBe(
        0,
      );
      const [topped] = await toppings.getToppedEvents(scene.userId, now);
      expect(topped).toMatchObject({ id: eventId, isPaidTopping: true });
    });

    it('decides once: the same result again changes nothing', async () => {
      const scene = await aScene();
      const paymentId = await aPayment(scene, await anEvent(scene, 5));

      await decide(scene, paymentId);
      await expect(decide(scene, paymentId)).resolves.toBe('ALREADY_DECIDED');
      expect(await prisma.eventTopping.count({ where: { paymentId } })).toBe(1);
    });

    it('keeps the money for a refund when the event was topped meanwhile', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 5);
      const paymentId = await aPayment(scene, eventId);
      await top(scene, eventId);

      await expect(decide(scene, paymentId)).resolves.toBe('REFUND_DUE');
      expect(await statusOf(paymentId)).toBe('REFUND_PENDING');
    });

    it('refunds for an event cancelled meanwhile, or once premium is over', async () => {
      const scene = await aScene();
      const cancelled = await anEvent(scene, 5, {
        status: EventStatus.CANCELLED,
      });
      const other = await anEvent(scene, 6);

      await expect(
        decide(scene, await aPayment(scene, cancelled)),
      ).resolves.toBe('REFUND_DUE');
      await endPremium(scene);
      await expect(decide(scene, await aPayment(scene, other))).resolves.toBe(
        'REFUND_DUE',
      );
      expect(
        await prisma.eventTopping.count({ where: { eventId: other } }),
      ).toBe(0);
    });

    // An account blocked while paying gets its money back.
    it('refunds once the account was blocked meanwhile', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 5);
      const paymentId = await aPayment(scene, eventId);
      await prisma.user.update({
        where: { id: scene.userId },
        data: { status: 'BLOCKED' },
      });

      await expect(decide(scene, paymentId)).resolves.toBe('REFUND_DUE');
      expect(await toppings.isTopped(eventId)).toBe(false);
    });

    it('only records a declined payment, and tops nothing', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 5);
      const paymentId = await aPayment(scene, eventId);

      await expect(
        decide(scene, paymentId, { outcome: 'FAILED', gatewayPaymentId: null }),
      ).resolves.toBe('NOT_PAID');
      expect(await statusOf(paymentId)).toBe('FAILED');
      expect(await toppings.isTopped(eventId)).toBe(false);
    });

    it('two payments for one event top it once and refund the other', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 5);
      const [a, b] = [
        await aPayment(scene, eventId),
        await aPayment(scene, eventId),
      ];

      const results = await Promise.all([decide(scene, a), decide(scene, b)]);

      expect(results.sort()).toEqual(['REFUND_DUE', 'TOPPED']);
      expect(await prisma.eventTopping.count({ where: { eventId } })).toBe(1);
    });

    it('keeps the CHECKs: the event only on a topping, no period on one paid', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 5);
      const base = {
        userId: scene.userId,
        amount: 2900,
        currency: 'CZK',
      };
      await expect(
        prisma.payment.create({
          data: { ...base, type: 'INITIAL', status: 'PENDING', eventId },
        }),
      ).rejects.toThrow(/payment_event_when_for_event/);
      await expect(
        prisma.payment.create({
          data: {
            ...base,
            type: 'EVENT_TOPPING',
            status: 'SUCCEEDED',
            eventId,
            decidedAt: now,
            periodStart: now,
            periodEnd: month.end,
          },
        }),
      ).rejects.toThrow(/payment_period_when_paid/);
    });

    it('lets the month be spent with toppings it includes after a paid one', async () => {
      const scene = await aScene();
      await decide(scene, await aPayment(scene, await anEvent(scene, 1)));
      const free = [
        await anEvent(scene, 2),
        await anEvent(scene, 3),
        await anEvent(scene, 4),
      ];

      for (const eventId of free) {
        await expect(top(scene, eventId)).resolves.toEqual({ ok: true });
      }
      await expect(top(scene, await anEvent(scene, 5))).resolves.toEqual({
        ok: false,
        violation: 'NO_TOPPING_LEFT',
      });
    });

    // The topping stays spent, but nothing says it any more.
    it('no longer counts a cancelled event as topped', async () => {
      const scene = await aScene();
      const eventId = await anEvent(scene, 1);
      await top(scene, eventId);
      await prisma.event.update({
        where: { id: eventId },
        data: { status: EventStatus.CANCELLED },
      });

      await expect(
        toppings.getToppedEvents(scene.userId, now),
      ).resolves.toEqual([]);
      const detail = await administration.getAdministrationDetail(eventId, now);
      expect(detail?.topping?.isActive).toBe(false);
      await expect(toppings.countToppings(scene.userId, month)).resolves.toBe(
        1,
      );
    });
  });
});
