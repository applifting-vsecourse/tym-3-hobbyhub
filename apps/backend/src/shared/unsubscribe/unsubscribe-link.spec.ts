import { createHmac } from 'node:crypto';
import {
  oneClickUnsubscribeHeaders,
  readUnsubscribeToken,
  unsubscribePageUrl,
  unsubscribeTokenOf,
} from './unsubscribe-link';

const config = {
  betterAuthSecret: 'secret',
  frontendUrl: 'https://hobbyhub.test',
  backendUrl: 'https://api.hobbyhub.test',
};
const jana = { userId: 'u1', topic: 'PROMOTIONS' as const };

describe('unsubscribe link', () => {
  it('says whom it unsubscribes and from what', () => {
    expect(
      readUnsubscribeToken(unsubscribeTokenOf(jana, config), config),
    ).toEqual(jana);
  });

  it('refuses a token signed with another secret', () => {
    const foreign = unsubscribeTokenOf(jana, { betterAuthSecret: 'other' });
    expect(readUnsubscribeToken(foreign, config)).toBeNull();
  });

  it("refuses one person's signature on another person", () => {
    const [, signature] = unsubscribeTokenOf(jana, config).split('.');
    const [payload] = unsubscribeTokenOf(
      { ...jana, userId: 'u2' },
      config,
    ).split('.');
    expect(readUnsubscribeToken(`${payload}.${signature}`, config)).toBeNull();
  });

  // BetterAuth signs its cookies with the same secret.
  it('refuses a signature made with the secret itself', () => {
    const [payload] = unsubscribeTokenOf(jana, config).split('.');
    const signature = createHmac('sha256', config.betterAuthSecret)
      .update(payload)
      .digest('base64url');
    expect(readUnsubscribeToken(`${payload}.${signature}`, config)).toBeNull();
  });

  it('refuses a topic the app does not have', () => {
    const token = unsubscribeTokenOf(
      { userId: 'u1', topic: 'CANCELLATIONS' as never },
      config,
    );
    expect(readUnsubscribeToken(token, config)).toBeNull();
  });

  it.each(['', '.', 'abc', 'a.b', 'a.b.c', `${'x'.repeat(40)}.ěšč`])(
    'refuses %j',
    (token) => {
      expect(readUnsubscribeToken(token, config)).toBeNull();
    },
  );

  it('leads the reader to the page and the mail client to the endpoint', () => {
    const token = unsubscribeTokenOf(jana, config);

    expect(unsubscribePageUrl(jana.topic, token, config)).toBe(
      `https://hobbyhub.test/unsubscribe?topic=PROMOTIONS&token=${token}`,
    );
    expect(oneClickUnsubscribeHeaders(jana, config)).toEqual({
      'List-Unsubscribe': `<https://api.hobbyhub.test/api/notifications/unsubscribe?token=${token}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    });
  });
});
