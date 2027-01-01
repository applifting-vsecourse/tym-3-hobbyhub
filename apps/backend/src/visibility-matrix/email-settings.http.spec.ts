// The row "Které e-maily si vypnul" of docs/visibility-matrix/README.md over
// HTTP (ADR-0059, ADR-0061): the owner reads and changes only their own
// switches, and the signed link switches off only whom and what it was signed
// for. On request: DB_TESTS=1 pnpm backend test email-settings.http
import 'dotenv/config';
import { isSwitchedOff } from '@/core/email/outbox/email-delivery';
import { EmailDeliveryRepository } from '@/core/email/outbox/email-delivery.repository';
import { Config } from '@/shared/config/config.service';
import { EmailTopic } from '@/shared/unsubscribe/email-topics';
import { unsubscribeTokenOf } from '@/shared/unsubscribe/unsubscribe-link';
import { createHttpTestApp, HttpTestApp, TestUser } from '@/test/http-test-app';
import { Test } from 'supertest';

// React Email imports dynamically, which jest cannot.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const SETTINGS = '/api/notifications/email-settings';

describeDb('e-mail settings over HTTP', () => {
  let t: HttpTestApp;
  let jana: TestUser;
  let petr: TestUser;

  beforeAll(async () => {
    t = await createHttpTestApp();
    jana = await t.aSignedInUser('Jana');
    petr = await t.aSignedInUser('Petr');
  }, 60_000);

  afterAll(() => t.close());

  beforeEach(async () => {
    await t.prisma.user.updateMany({
      where: { id: { in: [jana.id, petr.id] } },
      data: { disabledNotifications: [] },
    });
  });

  const offOf = async (user: TestUser): Promise<EmailTopic[]> => {
    const response = await t
      .http()
      .get(SETTINGS)
      .set('cookie', user.cookie)
      .expect(200);
    return (response.body as { disabledTopics: EmailTopic[] }).disabledTopics;
  };
  const save = (user: TestUser, disabledTopics: string[]): Test =>
    t.http().put(SETTINGS).set('cookie', user.cookie).send({ disabledTopics });
  const unsubscribe = (token: string): Test =>
    t.http().post('/api/notifications/unsubscribe').query({ token });
  const linkOf = (user: TestUser, topic: EmailTopic = 'RATINGS'): string =>
    unsubscribeTokenOf({ userId: user.id, topic }, t.app.get(Config));

  // A notification of Jana's whose e-mail is in the queue.
  const queued = async (
    type: 'RATING_PROMPT' | 'EVENT_CANCELLED',
    status: 'PENDING' | 'SENDING' = 'PENDING',
  ): Promise<{ id: string; emailId: string }> => {
    const { id, emailDelivery } = await t.prisma.notification.create({
      data: {
        recipientId: jana.id,
        type,
        emailDelivery: {
          create: {
            kind: 'NOTIFICATION',
            critical: false,
            status,
            recipientId: jana.id,
            toAddress: 'jana@example.com',
            subject: type,
            html: '<p></p>',
          },
        },
      },
      select: { id: true, emailDelivery: { select: { id: true } } },
    });
    return { id, emailId: emailDelivery?.id ?? '' };
  };

  it('has everything on and changes only its owner’s', async () => {
    await expect(offOf(jana)).resolves.toEqual([]);
    await save(jana, ['PROMOTIONS', 'REMINDERS']).expect(200);
    await expect(offOf(jana)).resolves.toEqual(['REMINDERS', 'PROMOTIONS']);
    await expect(offOf(petr)).resolves.toEqual([]);
  });

  it('refuses a stranger and what always comes', async () => {
    await t.http().get(SETTINGS).expect(401);
    await t.http().put(SETTINGS).send({ disabledTopics: [] }).expect(401);
    await save(jana, ['EVENT_CANCELLED']).expect(400);
  });

  it('unsubscribes without a session, only whom and what the link was signed for', async () => {
    await save(jana, ['PROMOTIONS']).expect(200);

    // Twice: the types are not kept twice, so one switch on is enough.
    await unsubscribe(linkOf(jana)).expect(200, { topic: 'RATINGS' });
    await unsubscribe(linkOf(jana)).expect(200);

    await expect(offOf(jana)).resolves.toEqual(['RATINGS', 'PROMOTIONS']);
    await expect(offOf(petr)).resolves.toEqual([]);
    const { disabledNotifications } = await t.prisma.user.findUniqueOrThrow({
      where: { id: jana.id },
      select: { disabledNotifications: true },
    });
    expect([...disabledNotifications].sort()).toEqual([
      'EVENT_PROMOTED',
      'HOSTED_RATING_PROMPT',
      'RATING_PROMPT',
    ]);
  });

  // RFC 8058: what a mail client sends.
  it('takes the one-click unsubscribe of a mail client', async () => {
    await unsubscribe(linkOf(jana))
      .type('form')
      .send('List-Unsubscribe=One-Click')
      .expect(200);
    await expect(offOf(jana)).resolves.toEqual(['RATINGS']);
  });

  it('changes nothing when the link is only opened', async () => {
    await t
      .http()
      .get('/api/notifications/unsubscribe')
      .query({ token: linkOf(jana) })
      .expect(404);
    await expect(offOf(jana)).resolves.toEqual([]);
  });

  it('refuses a changed link and one put together from two', async () => {
    const [payload] = linkOf(jana).split('.');
    const [, signature] = linkOf(petr).split('.');
    for (const token of [`${linkOf(jana)}x`, `${payload}.${signature}`, '']) {
      const response = await unsubscribe(token).expect(400);
      expect(response.body).toMatchObject({ code: 'INVALID_UNSUBSCRIBE_LINK' });
    }
    await expect(offOf(jana)).resolves.toEqual([]);
    await expect(offOf(petr)).resolves.toEqual([]);
  });

  it('withdraws what waits in the queue', async () => {
    const { id: rating } = await queued('RATING_PROMPT');
    const { id: cancelled } = await queued('EVENT_CANCELLED');

    await unsubscribe(linkOf(jana)).expect(200);

    const deliveries = await t.prisma.emailDelivery.findMany({
      where: { notificationId: { in: [rating, cancelled] } },
      select: { notificationId: true, skipReason: true },
    });
    expect(
      Object.fromEntries(
        deliveries.map((row) => [row.notificationId, row.skipReason]),
      ),
    ).toMatchObject({ [rating]: 'WITHDRAWN' });
    expect(
      deliveries.find((row) => row.notificationId === cancelled)?.skipReason,
    ).not.toBe('WITHDRAWN');
  });

  it('knows an e-mail that failed meanwhile and came back as switched off', async () => {
    const outbox = t.app.get(EmailDeliveryRepository, { strict: false });
    const now = new Date();
    const rating = await queued('RATING_PROMPT', 'SENDING');
    const cancelled = await queued('EVENT_CANCELLED', 'SENDING');

    await unsubscribe(linkOf(jana)).expect(200);
    await outbox.markRetry(rating.emailId, 1, now, 'timeout');
    await outbox.markRetry(cancelled.emailId, 1, now, 'timeout');

    const due = await outbox.findDue(now, { criticalOnly: false, limit: 1000 });
    const switchedOff = (id: string): boolean | undefined =>
      due.filter((email) => email.id === id).map(isSwitchedOff)[0];
    expect(switchedOff(rating.emailId)).toBe(true);
    expect(switchedOff(cancelled.emailId)).toBe(false);
  });
});
