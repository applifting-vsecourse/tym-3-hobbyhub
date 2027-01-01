// ADR-0034: promotions against a real PostgreSQL: who is picked, in what
// order, and the limits under concurrent requests. On request:
//   DB_TESTS=1 pnpm backend test event-promotion-db
import 'dotenv/config';
import { EmailOutbox } from '@/core/email/outbox/email-outbox.interface';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { EventListRepository } from '@/modules/event/repositories/event-list.repository';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { EmailSettingsService } from '@/modules/notification/services/email-settings.service';
import { Config } from '@/shared/config/config.service';
import { mock } from 'jest-mock-extended';
import {
  PAID_PROMOTION_MIN_RECIPIENTS,
  PromotionArea,
  PromotionAudience,
  PROMOTIONS_PER_PERIOD,
} from './domain/event-promotion';
import {
  EventPromotionRepository,
  PromoteResult,
  PromotionPaymentResult,
} from './repositories/event-promotion.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;
// Prague; a degree of latitude is about 111 km.
const prague = { latitude: 50.08, longitude: 14.42 };
const around: PromotionArea = { kind: 'AROUND', point: prague };

describeDb('event promotions in the database', () => {
  const prisma = new PrismaService();
  const repository = new EventPromotionRepository(prisma);
  const events = new EventListRepository(prisma);
  // Only who has promotions off is asked here; nothing is queued or signed.
  const emailSettings = new EmailSettingsService(
    new NotificationRepository(prisma),
    mock<EmailOutbox>(),
    mock<Config>(),
  );
  const now = new Date('2030-01-15T12:00:00Z');
  const period = {
    start: new Date('2030-01-01T12:00:00Z'),
    end: new Date('2030-02-01T12:00:00Z'),
  };
  const userIds: string[] = [];
  const eventIds: string[] = [];
  let categoryId: string;
  let activityId: string;

  const random = (): string => Math.random().toString(36).slice(2);

  beforeEach(async () => {
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${random()}`,
        icon: `cat-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryId = category.id;
    const activity = await prisma.activity.create({
      data: {
        name: `act-${random()}`,
        icon: 'florbal',
        categoryId,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 4,
      },
    });
    activityId = activity.id;
  });

  afterEach(async () => {
    // Payments outlive their user (ADR-0036): left behind, a refund
    // waiting here would show up in other suites' queues.
    await prisma.payment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.activity.deleteMany({ where: { categoryId } });
    await prisma.activityCategory.delete({ where: { id: categoryId } });
    eventIds.length = 0;
    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // Likes the activity and lives `km` north of the event, unless said otherwise.
  const aPlayer = async (
    km = 1,
    data: Partial<Prisma.UserCreateInput> = {},
  ): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: 'Test',
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
        homeStreet: 'Ulice 1',
        homeCity: 'Praha',
        homePostalCode: '11000',
        homeCountry: 'Česko',
        homeLatitude: prague.latitude + km / 111.2,
        homeLongitude: prague.longitude,
        travelRadiusKm: 10,
        interests: { create: { activityId } },
        ...data,
      },
    });
    userIds.push(user.id);
    return user.id;
  };

  const anEvent = async (
    organizerId: string,
    data: Partial<Prisma.EventUncheckedCreateInput> = {},
  ): Promise<string> => {
    const startAt = new Date(now.getTime() + 5 * DAY);
    const event = await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: 'PUBLISHED',
        venueType: 'PLACE',
        startAt,
        endAt: new Date(startAt.getTime() + 3600 * 1000),
        minParticipants: 2,
        maxParticipants: 8,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId,
        organizerId,
        ...data,
      },
    });
    eventIds.push(event.id);
    return event.id;
  };

  const audienceOf = (
    eventId: string,
    organizerId: string,
    area: PromotionArea = around,
  ): PromotionAudience => ({
    eventId,
    activityId,
    area,
    excludedUserIds: [organizerId],
  });

  const promote = (
    eventId: string,
    promoterId: string,
    at = now,
  ): Promise<PromoteResult> =>
    repository.promote({
      promoterId,
      period,
      limit: 3,
      audience: audienceOf(eventId, promoterId),
      now: at,
    });

  describe('whom it reaches', () => {
    it('the people within their own reach, the nearest first', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      const far = await aPlayer(9);
      const near = await aPlayer(2);
      await aPlayer(11);
      const travelsFar = await aPlayer(40, { travelRadiusKm: 50 });
      const byDefault = await aPlayer(20, { travelRadiusKm: null });

      await expect(
        repository.findRecipientIds(audienceOf(eventId, organizer), now),
      ).resolves.toEqual([near, far, byDefault, travelsFar]);
    });

    it('nobody without the activity, without a home or with a closed account', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      await aPlayer(1, { interests: undefined });
      await aPlayer(1, {
        homeStreet: null,
        homeCity: null,
        homePostalCode: null,
        homeCountry: null,
        homeLatitude: null,
        homeLongitude: null,
      });
      await aPlayer(1, { status: 'BLOCKED' });
      await aPlayer(1, { status: 'DELETED' });

      await expect(
        repository.findRecipientIds(audienceOf(eventId, organizer), now),
      ).resolves.toEqual([]);
    });

    it('nobody who switched promotions off; another topic does not matter', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      const quiet = await aPlayer(1, {
        disabledNotifications: ['EVENT_MESSAGE', 'EVENT_PROMOTED'],
      });
      const other = await aPlayer(2, {
        disabledNotifications: ['EVENT_MESSAGE'],
      });
      const never = await aPlayer(3);
      // The column allows NULL: nothing was ever switched off.
      await prisma.$executeRaw`
        UPDATE "user" SET "disabledNotifications" = NULL WHERE "id" = ${never}`;

      const notInterested = await emailSettings.usersWithout('PROMOTIONS');
      const audience = {
        ...audienceOf(eventId, organizer),
        excludedUserIds: [organizer, ...notInterested],
      };

      expect(notInterested).toContain(quiet);
      await expect(repository.findRecipientIds(audience, now)).resolves.toEqual(
        [other, never],
      );
      await expect(
        repository.promote({
          promoterId: organizer,
          period,
          limit: 3,
          audience,
          now,
        }),
      ).resolves.toEqual({ ok: true, recipientIds: [other, never] });
    });

    it('nobody who has a seat, asks for one or was refused', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      const [goes, asks, refused, stranger] = [
        await aPlayer(),
        await aPlayer(),
        await aPlayer(),
        await aPlayer(),
      ];
      await prisma.participation.create({
        data: { eventId, userId: goes, status: 'APPROVED' },
      });
      await prisma.participationRequest.createMany({
        data: [
          { eventId, userId: asks, status: 'PENDING' },
          { eventId, userId: refused, status: 'REJECTED', decidedAt: now },
        ],
      });

      await expect(
        repository.findRecipientIds(audienceOf(eventId, organizer), now),
      ).resolves.toEqual([stranger]);
    });

    it('anyone for an online event, and by the city without a position', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      const brno = await aPlayer(200, { homeCity: 'Brno' });
      const homeless = await aPlayer(1, {
        homeStreet: null,
        homeCity: null,
        homePostalCode: null,
        homeCountry: null,
        homeLatitude: null,
        homeLongitude: null,
      });

      const online = await repository.findRecipientIds(
        audienceOf(eventId, organizer, { kind: 'ANYWHERE' }),
        now,
      );
      expect([...online].sort()).toEqual([brno, homeless].sort());
      await expect(
        repository.findRecipientIds(
          audienceOf(eventId, organizer, { kind: 'CITY', city: 'BRNO' }),
          now,
        ),
      ).resolves.toEqual([brno]);
    });

    it('at most 50 people', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      for (let index = 0; index < 52; index += 1) await aPlayer(1);

      const result = await promote(eventId, organizer);

      expect(result.ok && result.recipientIds).toHaveLength(50);
      await expect(repository.findOfEvent(eventId)).resolves.toEqual({
        createdAt: now,
        recipientCount: 50,
      });
    });
  });

  describe('limits', () => {
    it('skips someone with 4 promotions in 7 days, and lets them back after', async () => {
      const player = await aPlayer(1);
      const other = await aPlayer(5);
      for (let index = 0; index < 4; index += 1) {
        const promoter = await aPlayer(500);
        const result = await promote(await anEvent(promoter), promoter);
        expect(result).toEqual({ ok: true, recipientIds: [player, other] });
      }
      const organizer = await aPlayer(500);
      const audience = audienceOf(await anEvent(organizer), organizer);

      await expect(repository.findRecipientIds(audience, now)).resolves.toEqual(
        [],
      );
      await expect(
        repository.findRecipientIds(
          audience,
          new Date(now.getTime() + 7 * DAY),
        ),
      ).resolves.toEqual([player, other]);
    });

    it('promotes an event once, even when asked twice at the same time', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);
      await aPlayer();

      const results = await Promise.all([
        promote(eventId, organizer),
        promote(eventId, organizer),
      ]);

      expect(results.filter((result) => result.ok)).toHaveLength(1);
    });

    it('sends nothing for an event filled since the service looked', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer, {
        maxParticipants: 2,
        externalOccupiedSpots: 2,
      });
      await aPlayer();

      await expect(promote(eventId, organizer)).resolves.toEqual({ ok: false });
      await expect(
        prisma.eventPromotion.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });

    it('never goes over the organizer’s limit at the same time', async () => {
      const organizer = await aPlayer();
      await aPlayer();
      const events: string[] = [];
      for (let index = 0; index < 5; index += 1) {
        events.push(await anEvent(organizer));
      }

      const results = await Promise.all(
        events.map((eventId) => promote(eventId, organizer)),
      );

      expect(results.filter((result) => result.ok)).toHaveLength(3);
      await expect(repository.countUsed(organizer, period)).resolves.toBe(3);
    });

    it('never goes over a person’s cap when organizers promote at once', async () => {
      const player = await aPlayer(1);
      const calls: [string, string][] = [];
      for (let index = 0; index < 6; index += 1) {
        const promoter = await aPlayer(500);
        calls.push([await anEvent(promoter), promoter]);
      }

      await Promise.all(calls.map((call) => promote(...call)));

      await expect(
        prisma.eventPromotionRecipient.count({ where: { userId: player } }),
      ).resolves.toBe(4);
    });

    it('counts only the promotions of the paid month', async () => {
      const organizer = await aPlayer();
      await aPlayer();
      await promote(
        await anEvent(organizer),
        organizer,
        new Date(period.start.getTime() - 1),
      );
      await promote(await anEvent(organizer), organizer, period.start);

      await expect(repository.countUsed(organizer, period)).resolves.toBe(1);
      await expect(repository.listUsed(organizer, period)).resolves.toEqual([
        expect.objectContaining({
          eventTitle: 'Test',
          promotedAt: period.start,
          recipientCount: 1,
        }),
      ]);
    });
  });

  // ADR-0043: one more promotion paid for once the month's are used.
  describe('paid over the monthly limit', () => {
    const withPremium = async (userId: string): Promise<void> => {
      await prisma.subscription.create({
        data: {
          userId,
          status: 'ACTIVE',
          currentPeriodStart: period.start,
          currentPeriodEnd: period.end,
        },
      });
    };

    // Premium, and the month's included promotions used on other events.
    const anOrganizerOverTheLimit = async (): Promise<string> => {
      const organizer = await aPlayer();
      await withPremium(organizer);
      for (let index = 0; index < PROMOTIONS_PER_PERIOD; index += 1) {
        await prisma.eventPromotion.create({
          data: {
            eventId: await anEvent(organizer),
            promoterId: organizer,
            createdAt: period.start,
          },
        });
      }
      return organizer;
    };

    // The offer sells a paid promotion from five people.
    const players = async (
      count = PAID_PROMOTION_MIN_RECIPIENTS,
    ): Promise<string[]> => {
      const ids: string[] = [];
      for (let index = 0; index < count; index += 1) {
        ids.push(await aPlayer(1 + index));
      }
      return ids;
    };

    const pay = async (userId: string, eventId: string): Promise<string> =>
      (
        await repository.createPromotionPayment({
          userId,
          eventId,
          amount: 2900,
          currency: 'CZK',
        })
      ).id;

    const decide = (
      paymentId: string,
      userId: string,
      eventId: string,
      outcome: 'SUCCEEDED' | 'FAILED' = 'SUCCEEDED',
    ): Promise<PromotionPaymentResult> =>
      repository.decidePromotionPayment({
        paymentId,
        userId,
        decision: {
          outcome,
          gatewayPaymentId: outcome === 'SUCCEEDED' ? `gw-${random()}` : null,
          cardLast4: '4242',
        },
        audience: audienceOf(eventId, userId),
        period,
        now,
      });

    const statusOf = async (paymentId: string): Promise<string> =>
      (await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } }))
        .status;

    it('promotes the event with the payment, outside the included limit', async () => {
      const organizer = await anOrganizerOverTheLimit();
      const reached = await players();
      const eventId = await anEvent(organizer);
      const paymentId = await pay(organizer, eventId);

      await expect(decide(paymentId, organizer, eventId)).resolves.toEqual({
        kind: 'PROMOTED',
        recipientIds: reached,
      });
      await expect(statusOf(paymentId)).resolves.toBe('SUCCEEDED');
      await expect(
        prisma.eventPromotion.findUnique({ where: { eventId } }),
      ).resolves.toMatchObject({ paymentId });
      await expect(repository.countUsed(organizer, period)).resolves.toBe(
        PROMOTIONS_PER_PERIOD,
      );
      await expect(repository.countPaidUsed(organizer, period)).resolves.toBe(
        1,
      );
      await expect(repository.listUsed(organizer, period)).resolves.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ eventId, isPaid: true }),
        ]),
      );
    });

    it('decides one result once, even when brought twice at the same time', async () => {
      const organizer = await anOrganizerOverTheLimit();
      await players();
      const eventId = await anEvent(organizer);
      const paymentId = await pay(organizer, eventId);

      const results = await Promise.all([
        decide(paymentId, organizer, eventId),
        decide(paymentId, organizer, eventId),
      ]);

      expect(results.map((result) => result.kind).sort()).toEqual([
        'ALREADY_DECIDED',
        'PROMOTED',
      ]);
    });

    it('refunds the second of two payments for one event', async () => {
      const organizer = await anOrganizerOverTheLimit();
      await players();
      const eventId = await anEvent(organizer);
      const first = await pay(organizer, eventId);
      const second = await pay(organizer, eventId);

      const results = await Promise.all([
        decide(first, organizer, eventId),
        decide(second, organizer, eventId),
      ]);

      expect(results.map((result) => result.kind).sort()).toEqual([
        'PROMOTED',
        'REFUND_DUE',
      ]);
      const statuses = [await statusOf(first), await statusOf(second)];
      expect(statuses.sort()).toEqual(['REFUND_PENDING', 'SUCCEEDED']);
    });

    it('refunds a payment once premium has ended', async () => {
      const organizer = await anOrganizerOverTheLimit();
      await prisma.subscription.update({
        where: { userId: organizer },
        data: { currentPeriodEnd: new Date(now.getTime() - DAY) },
      });
      await players();
      const eventId = await anEvent(organizer);
      const paymentId = await pay(organizer, eventId);

      await expect(decide(paymentId, organizer, eventId)).resolves.toEqual({
        kind: 'REFUND_DUE',
      });
      await expect(statusOf(paymentId)).resolves.toBe('REFUND_PENDING');
      await expect(
        prisma.eventPromotion.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });

    it('refunds a fourth paid promotion in the month', async () => {
      const organizer = await anOrganizerOverTheLimit();
      await players();
      for (let index = 0; index < 3; index += 1) {
        const eventId = await anEvent(organizer);
        await decide(await pay(organizer, eventId), organizer, eventId);
      }
      const eventId = await anEvent(organizer);

      await expect(
        decide(await pay(organizer, eventId), organizer, eventId),
      ).resolves.toEqual({ kind: 'REFUND_DUE' });
      await expect(repository.countPaidUsed(organizer, period)).resolves.toBe(
        3,
      );
    });

    // Under the lock, what the offer checked holds still.
    it('refunds a payment once fewer than five people are left to reach', async () => {
      const organizer = await anOrganizerOverTheLimit();
      await players(PAID_PROMOTION_MIN_RECIPIENTS - 1);
      const eventId = await anEvent(organizer);
      const paymentId = await pay(organizer, eventId);

      await expect(decide(paymentId, organizer, eventId)).resolves.toEqual({
        kind: 'REFUND_DUE',
      });
      await expect(
        prisma.eventPromotion.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });

    it('refunds a payment while an included promotion is left', async () => {
      const organizer = await aPlayer();
      await withPremium(organizer);
      await players();
      const eventId = await anEvent(organizer);
      const paymentId = await pay(organizer, eventId);

      await expect(decide(paymentId, organizer, eventId)).resolves.toEqual({
        kind: 'REFUND_DUE',
      });
      await expect(statusOf(paymentId)).resolves.toBe('REFUND_PENDING');
    });

    it('only records a refused payment', async () => {
      const organizer = await anOrganizerOverTheLimit();
      await players();
      const eventId = await anEvent(organizer);
      const paymentId = await pay(organizer, eventId);

      await expect(
        decide(paymentId, organizer, eventId, 'FAILED'),
      ).resolves.toEqual({ kind: 'NOT_PAID' });
      await expect(statusOf(paymentId)).resolves.toBe('FAILED');
      await expect(
        prisma.eventPromotion.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });

    it('keeps the event only on a payment for a topping or a promotion', async () => {
      const organizer = await aPlayer();
      const eventId = await anEvent(organizer);

      await expect(
        prisma.payment.create({
          data: {
            userId: organizer,
            eventId,
            type: 'INITIAL',
            status: 'PENDING',
            amount: 9900,
            currency: 'CZK',
          },
        }),
      ).rejects.toThrow(/payment_event_when_for_event/);
    });
  });

  // Visibility matrix: paid promotion is labelled wherever the event is listed.
  it('says in the list that an event is promoted, and only that one', async () => {
    const organizer = await aPlayer();
    await aPlayer();
    const promoted = await anEvent(organizer);
    const plain = await anEvent(organizer);
    await promote(promoted, organizer);

    const items = await events.getListItemsByIds([promoted, plain]);

    expect(
      Object.fromEntries(items.map((item) => [item.id, item.isPromoted])),
    ).toEqual({ [promoted]: true, [plain]: false });
  });

  it.each([
    ['cancelled', { status: 'CANCELLED', cancelledAt: now }],
    [
      'hidden',
      { isHidden: true, hiddenAt: now, hiddenReason: 'Porušuje pravidla' },
    ],
    ['group-only', { visibility: 'GROUP_ONLY' }],
    ['started', { startAt: new Date('2030-01-15T12:00:00Z') }],
  ] as const)('does not promote an event %s meanwhile', async (_, data) => {
    const organizer = await aPlayer();
    await aPlayer();
    const eventId = await anEvent(organizer);
    await prisma.event.update({ where: { id: eventId }, data });

    await expect(promote(eventId, organizer)).resolves.toEqual({ ok: false });
  });
});
