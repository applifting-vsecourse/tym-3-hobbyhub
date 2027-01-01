// Who may pay, and for what, over HTTP against a real PostgreSQL and the mock
// gateway: a result of somebody else's payment, or of a payment for something
// else, decides nothing. On request: DB_TESTS=1 pnpm backend test payments.http
import 'dotenv/config';
import { Payment } from '@/generated/prisma/client';
import {
  PAID_PROMOTION_MIN_RECIPIENTS,
  PROMOTIONS_PER_PERIOD,
} from '@/modules/event-promotion/domain/event-promotion';
import { TOPPINGS_PER_MONTH } from '@/modules/event/domain/event-topping';
import {
  anEvent,
  buyPremium,
  done,
  payAtGateway,
  refusal,
} from '@/test/http-scenes';
import {
  createHttpTestApp,
  HttpMethod,
  HttpTestApp,
  TestUser,
} from '@/test/http-test-app';

// React Email imports dynamically, which jest cannot; the e-mails are none of
// these tests' business.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

type Call = [method: HttpMethod, path: string, body?: object];

const COMPLETE = {
  subscription: '/subscription/checkout/complete',
  topping: '/event-toppings/checkout/complete',
  promotion: '/event-promotions/checkout/complete',
};

describeDb('writes over HTTP: payments', () => {
  let t: HttpTestApp;
  let activityId: string;
  let organizer: TestUser;
  let coOrganizer: TestUser;
  let otherOrganizer: TestUser;
  let newcomer: TestUser;
  let people: TestUser[];

  const moneyOf = async (): Promise<object> => {
    const userId = { in: people.map((person) => person.id) };
    const orderBy = { id: 'asc' } as const;
    return {
      payments: await t.prisma.payment.findMany({
        where: { userId },
        orderBy,
      }),
      subscriptions: await t.prisma.subscription.findMany({
        where: { userId },
        orderBy,
      }),
      toppings: await t.prisma.eventTopping.findMany({
        where: { userId },
        orderBy,
      }),
      promotions: await t.prisma.eventPromotion.findMany({
        where: { promoterId: userId },
        orderBy,
      }),
    };
  };

  const expectRefused = async (
    person: TestUser | undefined,
    call: Call,
    ...[status, code]: [number, string]
  ): Promise<void> => {
    const before = await moneyOf();
    const response = await t.send(person, ...call);
    expect(response.body).toEqual(refusal(status, code));
    expect(response.status).toBe(status);
    expect(await moneyOf()).toEqual(before);
  };

  const complete = (what: keyof typeof COMPLETE, result: string): Call => [
    'post',
    COMPLETE[what],
    { result },
  ];

  // What each payment must survive: nobody else, and no other kind of
  // purchase, may decide it.
  const expectOnlyPayerDecides = async (
    payer: TestUser,
    what: keyof typeof COMPLETE,
    result: string,
  ): Promise<void> => {
    await expectRefused(undefined, complete(what, result), 401, 'UNAUTHORIZED');
    await expectRefused(
      otherOrganizer,
      complete(what, result),
      404,
      'NOT_FOUND',
    );
    await expectRefused(
      payer,
      complete(what, `${result}x`),
      400,
      'PAYMENT_RESULT_INVALID',
    );
    for (const another of Object.keys(COMPLETE) as (keyof typeof COMPLETE)[]) {
      if (another === what) continue;
      await expectRefused(payer, complete(another, result), 404, 'NOT_FOUND');
    }
  };

  const paymentsOf = (person: TestUser): Promise<Payment[]> =>
    t.prisma.payment.findMany({
      where: { userId: person.id },
      orderBy: { createdAt: 'desc' },
    });
  const subscriptionOf = (person: TestUser): Promise<object | null> =>
    t.prisma.subscription.findUnique({ where: { userId: person.id } });

  const anOrganizedEvent = async (): Promise<string> => {
    const eventId = await anEvent(t, organizer, activityId);
    // No endpoint names a co-organizer yet.
    await t.prisma.event.update({
      where: { id: eventId },
      data: { coOrganizers: { connect: { id: coOrganizer.id } } },
    });
    return eventId;
  };

  beforeAll(async () => {
    t = await createHttpTestApp();
    activityId = await t.anActivity();
    organizer = await t.aSignedInUser('Organizator');
    coOrganizer = await t.aSignedInUser('Spolu');
    otherOrganizer = await t.aSignedInUser('Jiny');
    newcomer = await t.aSignedInUser('Novacek');
    people = [organizer, coOrganizer, otherOrganizer, newcomer];
    // Enough people near the events for a promotion to be sold.
    for (let i = 0; i < PAID_PROMOTION_MIN_RECIPIENTS; i++) {
      const fan = await t.aSignedInUser('Fanousek');
      await t.prisma.user.update({
        where: { id: fan.id },
        data: {
          homeStreet: 'Dlouhá 2',
          homeCity: 'Praha',
          homePostalCode: '11000',
          homeCountry: 'Česko',
          homeLatitude: 50.08,
          homeLongitude: 14.42,
          interests: { create: { activityId } },
        },
      });
    }
  }, 60_000);

  afterAll(async () => {
    await t.close();
  });

  // All but `newcomer` start every test with a fresh month of premium.
  beforeEach(async () => {
    for (const person of [organizer, coOrganizer, otherOrganizer]) {
      await buyPremium(t, person);
    }
  }, 30_000);

  afterEach(async () => {
    const userId = { in: people.map((person) => person.id) };
    await t.prisma.payment.deleteMany({ where: { userId } });
    await t.prisma.event.deleteMany({ where: { organizerId: userId } });
    await t.prisma.subscription.deleteMany({ where: { userId } });
  });

  describe('premium', () => {
    it('is bought by the payer alone, and once', async () => {
      await expectRefused(
        undefined,
        ['post', '/subscription/checkout'],
        401,
        'UNAUTHORIZED',
      );
      const checkout = await t.send(newcomer, 'post', '/subscription/checkout');
      expect(checkout.status).toBe(201);
      await expect(paymentsOf(newcomer)).resolves.toMatchObject([
        { type: 'INITIAL', status: 'PENDING' },
      ]);

      const result = await payAtGateway(t, checkout);
      await expectOnlyPayerDecides(newcomer, 'subscription', result);
      await expect(subscriptionOf(newcomer)).resolves.toBeNull();

      const paid = await t.send(newcomer, ...complete('subscription', result));
      expect(paid.status).toBe(200);
      expect(paid.body).toMatchObject({
        outcome: 'SUCCEEDED',
        subscription: { isPremium: true },
      });
      await expect(paymentsOf(newcomer)).resolves.toMatchObject([
        { status: 'SUCCEEDED' },
      ]);

      const before = await moneyOf();
      await t.send(newcomer, ...complete('subscription', result)).expect(200);
      expect(await moneyOf()).toEqual(before);
    });

    it('is cancelled and resumed by its owner alone', async () => {
      const others = (): Promise<object[]> =>
        t.prisma.subscription.findMany({
          where: { userId: { in: [coOrganizer.id, otherOrganizer.id] } },
          orderBy: { id: 'asc' },
        });
      const before = await others();
      for (const [action, cancelAtPeriodEnd] of [
        ['cancel', true],
        ['resume', false],
      ] as const) {
        const call: Call = ['post', `/subscription/${action}`];
        await expectRefused(undefined, call, 401, 'UNAUTHORIZED');
        await expectRefused(newcomer, call, 400, 'NOT_SUBSCRIBED');
        await t.send(organizer, ...call).expect(200);
        await expect(subscriptionOf(organizer)).resolves.toMatchObject({
          status: 'ACTIVE',
          cancelAtPeriodEnd,
        });
      }
      await expect(others()).resolves.toEqual(before);
    });

    it('is charged to a new card only its owner verified', async () => {
      const change: Call = ['post', '/subscription/card'];
      await expectRefused(undefined, change, 401, 'UNAUTHORIZED');
      await expectRefused(newcomer, change, 400, 'NOT_SUBSCRIBED');

      const checkout = await t.send(organizer, ...change);
      expect(checkout.status).toBe(201);
      const result = await payAtGateway(t, checkout, '4000000000000341');
      await expectOnlyPayerDecides(organizer, 'subscription', result);

      await t.send(organizer, ...complete('subscription', result)).expect(200);
      await expect(subscriptionOf(organizer)).resolves.toMatchObject({
        paymentMethodLast4: '0341',
      });
      const [verification] = await paymentsOf(organizer);
      expect(verification).toMatchObject({
        type: 'CARD_VERIFICATION',
        status: 'REFUNDED',
      });
      await expect(subscriptionOf(otherOrganizer)).resolves.toMatchObject({
        paymentMethodLast4: '4242',
      });
    });
  });

  describe.each([
    {
      what: 'topping' as const,
      path: 'topping',
      perMonth: TOPPINGS_PER_MONTH,
      checkoutStatus: 201,
      notTheirs: [400, 'INCLUDED_TOPPING_LEFT'] as [number, string],
      recordsOf: (eventId: string): Promise<object[]> =>
        t.prisma.eventTopping.findMany({ where: { eventId } }),
    },
    {
      what: 'promotion' as const,
      path: 'promotion',
      perMonth: PROMOTIONS_PER_PERIOD,
      checkoutStatus: 200,
      notTheirs: [400, 'INCLUDED_PROMOTION_LEFT'] as [number, string],
      recordsOf: (eventId: string): Promise<object[]> =>
        t.prisma.eventPromotion.findMany({ where: { eventId } }),
    },
  ])(
    'the $what of an event',
    ({ what, path, perMonth, checkoutStatus, notTheirs, recordsOf }) => {
      const use = (eventId: string): Call => [
        'post',
        `/events/${eventId}/${path}`,
      ];
      const startPaying = (eventId: string): Call => [
        'post',
        `/events/${eventId}/${path}/checkout`,
      ];

      it('belongs to the main organizer alone', async () => {
        const eventId = await anOrganizedEvent();
        for (const call of [use(eventId), startPaying(eventId)]) {
          await expectRefused(undefined, call, 401, 'UNAUTHORIZED');
          // With premium of their own, so only the event is in the way.
          await expectRefused(otherOrganizer, call, 404, 'NOT_FOUND');
          await expectRefused(coOrganizer, call, 403, 'NOT_MAIN_ORGANIZER');
        }
        await t.send(organizer, ...use(eventId)).expect(201);
        await expect(recordsOf(eventId)).resolves.toMatchObject([
          { paymentId: null },
        ]);
      });

      it('over the month is sold to the payer alone, for that event', async () => {
        for (let i = 0; i < perMonth; i++) {
          done(await t.send(organizer, ...use(await anOrganizedEvent())));
        }
        const eventId = await anOrganizedEvent();
        const checkout = await t.send(organizer, ...startPaying(eventId));
        expect(checkout.status).toBe(checkoutStatus);
        const result = await payAtGateway(t, checkout);
        await expectOnlyPayerDecides(organizer, what, result);
        await expect(recordsOf(eventId)).resolves.toEqual([]);

        const paid = await t.send(organizer, ...complete(what, result));
        expect(paid.status).toBe(200);
        expect(paid.body).toMatchObject({ outcome: 'SUCCEEDED', eventId });
        const [payment] = await paymentsOf(organizer);
        expect(payment).toMatchObject({ status: 'SUCCEEDED', eventId });
        await expect(recordsOf(eventId)).resolves.toMatchObject([
          { paymentId: payment.id },
        ]);
      });

      it('is not sold while the month has one left', async () => {
        const eventId = await anOrganizedEvent();
        await expectRefused(organizer, startPaying(eventId), ...notTheirs);
      });
    },
  );
});
