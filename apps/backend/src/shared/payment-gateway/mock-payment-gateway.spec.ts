import { Config } from '@/shared/config/config.service';
import { MOCK_CHECKOUT_PATH, MockPaymentGateway } from './mock-payment-gateway';

// #297, ADR-0032: the mock gateway charges nothing, but nobody can forge what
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

// A test card as the page sends it: a future expiry and a CVC.
const NEXT_YEAR = String((new Date().getFullYear() + 1) % 100).padStart(2, '0');
const card = (
  number: string,
): { number: string; expiry: string; cvc: string } => ({
  number,
  expiry: `12/${NEXT_YEAR}`,
  cvc: '123',
});

// Where the gateway sends the user back; fails the test if it did not.
const backUrl = (answer: ReturnType<MockPaymentGateway['pay']>): string => {
  if (!answer || !('redirectUrl' in answer)) {
    throw new Error(`Not sent back: ${JSON.stringify(answer)}`);
  }
  return answer.redirectUrl;
};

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

    const back = {
      redirectUrl: backUrl(mock.pay(session, card('4242424242424242'), NOW)),
    };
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

  it('declines the 0002 test card, saving nothing', async () => {
    const mock = gateway();
    const { session } = await startCheckout(mock);

    const back = backUrl(mock.pay(session, card('4000000000000002'), NOW));
    const result = await mock.verifyCheckoutResult(resultOf(back), NOW);

    expect(result).toMatchObject({
      outcome: 'FAILED',
      paymentMethodId: null,
      cardLast4: null,
    });
  });

  // It runs in production: a real card is never taken, not even declined.
  it.each([
    [
      'a valid card that is no test card',
      card('4111111111111111'),
      'NOT_A_TEST_CARD',
    ],
    ['a number that fails Luhn', card('1234123412341234'), 'INVALID_NUMBER'],
    [
      'an expired test card',
      { ...card('4242424242424242'), expiry: '01/20' },
      'INVALID_EXPIRY',
    ],
    [
      'a test card without a CVC',
      { ...card('4242424242424242'), cvc: '1' },
      'INVALID_CVC',
    ],
  ])('refuses %s without a result', async (_name, details, violation) => {
    const mock = gateway();
    const { session } = await startCheckout(mock);

    expect(mock.pay(session, details, NOW)).toEqual({
      violations: [violation],
    });
  });

  it('does not judge a card for a forged checkout', () => {
    expect(gateway().pay('forged', card('4111111111111111'), NOW)).toBeNull();
  });

  it('pays once with the 0341 card, then fails every renewal', async () => {
    const mock = gateway();
    const { session } = await startCheckout(mock);

    const back = {
      redirectUrl: backUrl(mock.pay(session, card('4000000000000341'), NOW)),
    };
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
        backUrl(other.pay(session, card('4242424242424242'), NOW)),
      );

      await expect(
        gateway().verifyCheckoutResult(forged, NOW),
      ).resolves.toBeNull();
    });

    it('refuses a result whose body was changed', async () => {
      const mock = gateway();
      const { session } = await startCheckout(mock);
      const token = resultOf(
        backUrl(mock.pay(session, card('4000000000000002'), NOW)),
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
      expect(mock.pay(result, card('4242424242424242'), NOW)).toBeNull();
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
    expect(mock.pay(session, card('4242424242424242'), later)).toBeNull();
  });
});
