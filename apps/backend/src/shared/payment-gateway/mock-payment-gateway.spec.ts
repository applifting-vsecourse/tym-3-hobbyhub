import { Config } from '@/shared/config/config.service';
import { MOCK_CHECKOUT_PATH, MockPaymentGateway } from './mock-payment-gateway';

// ADR-0032: the mock gateway charges nothing, but nobody can forge what
// it signs.

const NOW = new Date('2030-01-15T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const config = {
  betterAuthSecret: 'test-secret',
  frontendUrl: 'http://front.test',
} as Config;

const gateway = (secret = config.betterAuthSecret): MockPaymentGateway =>
  new MockPaymentGateway({ ...config, betterAuthSecret: secret } as Config);

const request = {
  reference: 'pay1',
  amount: 9900,
  currency: 'CZK',
  description: 'HobbyHub Premium',
  purpose: 'PREMIUM' as const,
  returnUrl: 'http://front.test/premium',
};

const sessionOf = (redirectUrl: string): string =>
  new URL(redirectUrl).searchParams.get('session')!;
const resultOf = (redirectUrl: string): string =>
  new URL(redirectUrl).searchParams.get('checkout')!;

const startCheckout = async (
  mock = gateway(),
): Promise<{ checkoutId: string; session: string }> => {
  const checkout = await mock.createCheckout(request, NOW);
  return {
    checkoutId: checkout.checkoutId,
    session: sessionOf(checkout.redirectUrl),
  };
};

describe('MockPaymentGateway', () => {
  it('sends the user to its own page with the signed checkout', async () => {
    const mock = gateway();
    const checkout = await mock.createCheckout(request, NOW);

    expect(checkout.redirectUrl).toMatch(
      new RegExp(`^http://front.test${MOCK_CHECKOUT_PATH}\\?session=`),
    );
    expect(mock.describeCheckout(sessionOf(checkout.redirectUrl), NOW)).toEqual(
      {
        amount: 9900,
        currency: 'CZK',
        description: 'HobbyHub Premium',
        purpose: 'PREMIUM',
      },
    );
  });

  it('pays with the always-succeeding card and saves a card that renews', async () => {
    const mock = gateway();
    const { checkoutId, session } = await startCheckout(mock);

    const back = mock.pay(session, '4242424242424242', NOW)!;
    expect(back.redirectUrl).toMatch(
      /^http:\/\/front.test\/premium\?checkout=/,
    );
    const result = await mock.verifyCheckoutResult(
      resultOf(back.redirectUrl),
      NOW,
    );

    expect(result).toEqual({
      checkoutId,
      reference: 'pay1',
      outcome: 'SUCCEEDED',
      gatewayPaymentId: expect.stringMatching(/^mock_pi_/),
      paymentMethodId: expect.stringMatching(/^mock_pm_ok_/),
      cardLast4: '4242',
    });
    await expect(
      mock.chargeSaved({
        reference: 'pay2',
        paymentMethodId: result!.paymentMethodId!,
        amount: 9900,
        currency: 'CZK',
      }),
    ).resolves.toMatchObject({ outcome: 'SUCCEEDED' });
  });

  it.each([['4000000000000002'], ['1234123412341234']])(
    'declines card %s, saving nothing',
    async (card) => {
      const mock = gateway();
      const { session } = await startCheckout(mock);

      const back = mock.pay(session, card, NOW)!;
      const result = await mock.verifyCheckoutResult(
        resultOf(back.redirectUrl),
        NOW,
      );

      expect(result).toMatchObject({
        outcome: 'FAILED',
        paymentMethodId: null,
        // Which card it was, for the history of payments.
        cardLast4: card.slice(-4),
      });
    },
  );

  it('pays once with the 0341 card, then fails every renewal', async () => {
    const mock = gateway();
    const { session } = await startCheckout(mock);

    const back = mock.pay(session, '4000000000000341', NOW)!;
    const result = await mock.verifyCheckoutResult(
      resultOf(back.redirectUrl),
      NOW,
    );
    expect(result?.outcome).toBe('SUCCEEDED');

    await expect(
      mock.chargeSaved({
        reference: 'pay2',
        paymentMethodId: result!.paymentMethodId!,
        amount: 9900,
        currency: 'CZK',
      }),
    ).resolves.toMatchObject({ outcome: 'FAILED' });
  });

  it('sends back a cancelled checkout without a payment', async () => {
    const mock = gateway();
    const { session } = await startCheckout(mock);

    const back = mock.cancel(session, NOW)!;
    await expect(
      mock.verifyCheckoutResult(resultOf(back.redirectUrl), NOW),
    ).resolves.toMatchObject({
      outcome: 'CANCELLED',
      gatewayPaymentId: null,
      paymentMethodId: null,
    });
  });

  describe('forgery', () => {
    it('refuses a result signed with another secret', async () => {
      const other = gateway('another-secret');
      const { session } = await startCheckout(other);
      const forged = resultOf(
        other.pay(session, '4242424242424242', NOW)!.redirectUrl,
      );

      await expect(
        gateway().verifyCheckoutResult(forged, NOW),
      ).resolves.toBeNull();
    });

    it('refuses a result whose body was changed', async () => {
      const mock = gateway();
      const { session } = await startCheckout(mock);
      const token = resultOf(
        mock.pay(session, '4000000000000002', NOW)!.redirectUrl,
      );
      const [body, signature] = token.split('.');
      const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
      const changed = Buffer.from(
        JSON.stringify({ ...claims, outcome: 'SUCCEEDED' }),
      ).toString('base64url');

      await expect(
        mock.verifyCheckoutResult(`${changed}.${signature}`, NOW),
      ).resolves.toBeNull();
    });

    it('does not take a checkout for a result, or a result for a checkout', async () => {
      const mock = gateway();
      const { session } = await startCheckout(mock);
      const result = resultOf(mock.cancel(session, NOW)!.redirectUrl);

      await expect(mock.verifyCheckoutResult(session, NOW)).resolves.toBeNull();
      expect(mock.describeCheckout(result, NOW)).toBeNull();
      expect(mock.pay(result, '4242424242424242', NOW)).toBeNull();
    });

    it.each([[''], ['garbage'], ['a.b.c'], ['a.b']])(
      'refuses the token %p',
      async (token) => {
        await expect(
          gateway().verifyCheckoutResult(token, NOW),
        ).resolves.toBeNull();
        expect(gateway().describeCheckout(token, NOW)).toBeNull();
      },
    );
  });

  it('lets a checkout expire after an hour', async () => {
    const mock = gateway();
    const { session } = await startCheckout(mock);
    const later = new Date(NOW.getTime() + HOUR);

    expect(mock.describeCheckout(session, later)).toBeNull();
    expect(mock.pay(session, '4242424242424242', later)).toBeNull();
  });
});
