// The row "Jestli chce pozvánky na propagované akce" of
// docs/visibility-matrix/README.md over HTTP (ADR-0059): the owner reads and
// changes only their own switch, and the signed link switches off only whom it
// was signed for. On request: DB_TESTS=1 pnpm backend test notification-settings.http
import 'dotenv/config';
import { Config } from '@/shared/config/config.service';
import { unsubscribeTokenOf } from '@/shared/unsubscribe/unsubscribe-link';
import { createHttpTestApp, HttpTestApp, TestUser } from '@/test/http-test-app';

// React Email imports dynamically, which jest cannot.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const SETTINGS = '/api/notifications/settings';

describeDb('notification settings over HTTP', () => {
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

  const isOn = async (user: TestUser): Promise<boolean> => {
    const response = await t
      .http()
      .get(SETTINGS)
      .set('cookie', user.cookie)
      .expect(200);
    const [promoted] = response.body as { type: string; isEnabled: boolean }[];
    expect(promoted.type).toBe('EVENT_PROMOTED');
    return promoted.isEnabled;
  };
  const change = (
    user: TestUser,
    isEnabled: boolean,
    type = 'EVENT_PROMOTED',
  ) =>
    t
      .http()
      .put(`${SETTINGS}/${type}`)
      .set('cookie', user.cookie)
      .send({ isEnabled });
  const unsubscribe = (token: string) =>
    t.http().post('/api/notifications/unsubscribe').query({ token });
  const linkOf = (user: TestUser): string =>
    unsubscribeTokenOf(
      { userId: user.id, type: 'EVENT_PROMOTED' },
      t.app.get(Config),
    );

  it('is on by default and changes only its owner’s', async () => {
    await expect(isOn(jana)).resolves.toBe(true);

    // Twice: the type is not kept twice, so one switch on is enough.
    await change(jana, false).expect(200);
    await change(jana, false).expect(200);
    await expect(isOn(jana)).resolves.toBe(false);
    await expect(isOn(petr)).resolves.toBe(true);

    await change(jana, true).expect(200);
    await expect(isOn(jana)).resolves.toBe(true);
  });

  it('keeps the other types switched off', async () => {
    await t.prisma.user.update({
      where: { id: jana.id },
      data: { disabledNotifications: ['EVENT_MESSAGE'] },
    });
    await change(jana, false).expect(200);
    await change(jana, true).expect(200);

    await expect(
      t.prisma.user.findUniqueOrThrow({
        where: { id: jana.id },
        select: { disabledNotifications: true },
      }),
    ).resolves.toEqual({ disabledNotifications: ['EVENT_MESSAGE'] });
  });

  it('refuses a stranger and a type without a switch', async () => {
    await t.http().get(SETTINGS).expect(401);
    await t
      .http()
      .put(`${SETTINGS}/EVENT_PROMOTED`)
      .send({ isEnabled: false })
      .expect(401);
    await change(jana, false, 'EVENT_CANCELLED').expect(400);
  });

  it('unsubscribes without a session, only whom the link was signed for', async () => {
    await unsubscribe(linkOf(jana)).expect(200, {
      type: 'EVENT_PROMOTED',
      isEnabled: false,
    });
    await unsubscribe(linkOf(jana)).expect(200);

    await expect(isOn(jana)).resolves.toBe(false);
    await expect(isOn(petr)).resolves.toBe(true);
  });

  // RFC 8058: what a mail client sends.
  it('takes the one-click unsubscribe of a mail client', async () => {
    await unsubscribe(linkOf(jana))
      .type('form')
      .send('List-Unsubscribe=One-Click')
      .expect(200);

    await expect(isOn(jana)).resolves.toBe(false);
  });

  it('changes nothing when the link is only opened', async () => {
    await t
      .http()
      .get('/api/notifications/unsubscribe')
      .query({ token: linkOf(jana) })
      .expect(404);

    await expect(isOn(jana)).resolves.toBe(true);
  });

  it('refuses a changed link and one put together from two', async () => {
    const [payload] = linkOf(jana).split('.');
    const [, signature] = linkOf(petr).split('.');
    for (const token of [`${linkOf(jana)}x`, `${payload}.${signature}`, '']) {
      const response = await unsubscribe(token).expect(400);
      expect(response.body).toMatchObject({ code: 'INVALID_UNSUBSCRIBE_LINK' });
    }
    await expect(isOn(jana)).resolves.toBe(true);
    await expect(isOn(petr)).resolves.toBe(true);
  });
});
