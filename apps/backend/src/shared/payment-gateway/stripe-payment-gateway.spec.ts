import * as Stripe from 'stripe';
import { CheckoutRequest } from './payment-gateway';
import {
  checkoutResultOf,
  StripeClient,
  StripePaymentGateway,
} from './stripe-payment-gateway';

// ADR-0045: the gateway against a fake Stripe client. What Stripe itself
// answers was tried against its test mode when this was written.

const NOW = new Date('2026-12-09T12:00:00Z');

const invalidRequest = (
  code = 'resource_missing',
): Stripe.errors.StripeInvalidRequestError =>
  new Stripe.errors.StripeInvalidRequestError({
    type: 'invalid_request_error',
    message: 'No such thing',
    code,
  });

// The calls the gateway makes, each a jest.fn to answer and inspect.
type FakeStripe = {
  customers: { create: jest.Mock };
  checkout: {
    sessions: {
      create: jest.Mock;
      retrieve: jest.Mock;
      list: jest.Mock;
      expire: jest.Mock;
    };
  };
  paymentIntents: { create: jest.Mock };
  paymentMethods: { retrieve: jest.Mock };
  refunds: { create: jest.Mock };
};

const fakeStripe = (): {
  stripe: FakeStripe;
  gateway: StripePaymentGateway;
} => {
  const stripe: FakeStripe = {
    customers: { create: jest.fn().mockResolvedValue({ id: 'cus_1' }) },
    checkout: {
      sessions: {
        create: jest.fn().mockResolvedValue({
          id: 'cs_test_1',
          url: 'https://checkout.stripe.com/c/pay/cs_test_1',
        }),
        retrieve: jest.fn(),
        list: jest.fn(),
        expire: jest.fn().mockResolvedValue({}),
      },
    },
    paymentIntents: { create: jest.fn() },
    paymentMethods: {
      retrieve: jest.fn().mockResolvedValue({ id: 'pm_1', customer: 'cus_1' }),
    },
    refunds: { create: jest.fn().mockResolvedValue({ id: 're_1' }) },
  };
  return {
    stripe,
    gateway: new StripePaymentGateway(stripe as unknown as StripeClient),
  };
};

const request = (extra: Partial<CheckoutRequest> = {}): CheckoutRequest => ({
  reference: 'payment-1',
  amount: 9900,
  currency: 'CZK',
  description: 'HobbyHub Premium',
  purpose: 'PREMIUM',
  returnUrl: 'http://front.test/premium',
  ...extra,
});

const card = { id: 'pm_1', card: { last4: '4242' } };

const session = (
  extra: Partial<Stripe.Checkout.Session>,
): Stripe.Checkout.Session =>
  ({
    id: 'cs_test_1',
    client_reference_id: 'payment-1',
    mode: 'payment',
    status: 'complete',
    payment_status: 'paid',
    payment_intent: { id: 'pi_1', payment_method: card },
    setup_intent: null,
    ...extra,
  }) as unknown as Stripe.Checkout.Session;

describe('StripePaymentGateway', () => {
  describe('createCheckout', () => {
    it('sends premium to Stripe for the card, saved for the renewals', async () => {
      const { stripe, gateway } = fakeStripe();

      await expect(gateway.createCheckout(request(), NOW)).resolves.toEqual({
        checkoutId: 'cs_test_1',
        redirectUrl: 'https://checkout.stripe.com/c/pay/cs_test_1',
      });

      expect(stripe.checkout.sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'payment',
          customer: 'cus_1',
          client_reference_id: 'payment-1',
          allowed_payment_method_types: ['card'],
          expires_at: NOW.getTime() / 1000 + 60 * 60,
          // Stripe fills in the id; it must arrive as the literal braces.
          success_url:
            'http://front.test/premium?checkout={CHECKOUT_SESSION_ID}',
          cancel_url: 'http://front.test/premium?checkout=cus_1',
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: 'czk',
                unit_amount: 9900,
                product_data: { name: 'HobbyHub Premium' },
              },
            },
          ],
          payment_intent_data: {
            metadata: { reference: 'payment-1' },
            setup_future_usage: 'off_session',
          },
        }),
      );
    });

    it('does not save the card of a one-off payment', async () => {
      const { stripe, gateway } = fakeStripe();

      await gateway.createCheckout(
        request({
          purpose: 'EVENT_TOPPING',
          returnUrl: 'http://front.test/events/e?pay=topping',
        }),
        NOW,
      );

      const params = stripe.checkout.sessions.create.mock.calls[0][0];
      expect(params.payment_intent_data).toEqual({
        metadata: { reference: 'payment-1' },
      });
      expect(params.success_url).toBe(
        'http://front.test/events/e?pay=topping&checkout={CHECKOUT_SESSION_ID}',
      );
    });

    // Stripe's minimum for CZK is 15 Kč; the 1 Kč card check is no charge.
    it('checks a card by saving it, charging nothing', async () => {
      const { stripe, gateway } = fakeStripe();

      await gateway.createCheckout(
        request({ purpose: 'CARD_VERIFICATION', amount: 100 }),
        NOW,
      );

      const params = stripe.checkout.sessions.create.mock.calls[0][0];
      expect(params).toMatchObject({ mode: 'setup', currency: 'czk' });
      expect(params).not.toHaveProperty('line_items');
    });
  });

  describe('checkoutResultOf', () => {
    it('reads a paid session, with the card for the renewals', () => {
      expect(checkoutResultOf(session({}))).toEqual({
        checkoutId: 'cs_test_1',
        reference: 'payment-1',
        outcome: 'SUCCEEDED',
        gatewayPaymentId: 'pi_1',
        paymentMethodId: 'pm_1',
        cardLast4: '4242',
      });
    });

    it('reads a card check, the SetupIntent standing in for the payment', () => {
      expect(
        checkoutResultOf(
          session({
            mode: 'setup',
            payment_status: 'no_payment_required',
            payment_intent: null,
            setup_intent: {
              id: 'seti_1',
              status: 'succeeded',
              payment_method: card,
            } as unknown as Stripe.SetupIntent,
          }),
        ),
      ).toMatchObject({
        outcome: 'SUCCEEDED',
        gatewayPaymentId: 'seti_1',
        paymentMethodId: 'pm_1',
        cardLast4: '4242',
      });
    });

    it('takes an expired session as cancelled', () => {
      expect(checkoutResultOf(session({ status: 'expired' }))).toMatchObject({
        outcome: 'CANCELLED',
        gatewayPaymentId: null,
        paymentMethodId: null,
      });
    });

    it.each([
      ['still open', { status: 'open' as const }],
      ['complete but not paid', { payment_status: 'unpaid' as const }],
      ['not ours', { client_reference_id: null }],
    ])('decides nothing for a session %s', (_name, extra) => {
      expect(checkoutResultOf(session(extra))).toBeNull();
    });
  });

  describe('verifyCheckoutResult', () => {
    it('asks Stripe about the session the user came back with', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.checkout.sessions.retrieve.mockResolvedValue(session({}));

      await expect(
        gateway.verifyCheckoutResult('cs_test_1'),
      ).resolves.toMatchObject({
        outcome: 'SUCCEEDED',
        reference: 'payment-1',
      });
      expect(stripe.checkout.sessions.retrieve).toHaveBeenCalledWith(
        'cs_test_1',
        { expand: expect.arrayContaining(['payment_intent.payment_method']) },
      );
    });

    it('expires the session the user went back from, then calls it cancelled', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.checkout.sessions.list.mockResolvedValue({
        data: [session({ status: 'open' })],
      });
      stripe.checkout.sessions.retrieve.mockResolvedValue(
        session({ status: 'expired' }),
      );

      await expect(
        gateway.verifyCheckoutResult('cus_1'),
      ).resolves.toMatchObject({ outcome: 'CANCELLED' });
      expect(stripe.checkout.sessions.list).toHaveBeenCalledWith({
        customer: 'cus_1',
        limit: 1,
      });
      expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith('cs_test_1');
    });

    // Paid in the moment between the click and the expiry: the money counts.
    it('reports paid a session paid before it could be expired', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.checkout.sessions.list.mockResolvedValue({
        data: [session({ status: 'open' })],
      });
      stripe.checkout.sessions.expire.mockRejectedValue(invalidRequest());
      stripe.checkout.sessions.retrieve.mockResolvedValue(session({}));

      await expect(
        gateway.verifyCheckoutResult('cus_1'),
      ).resolves.toMatchObject({ outcome: 'SUCCEEDED' });
    });

    it.each([['cs_test_made_up'], ['cus_made_up']])(
      'takes %s, unknown to Stripe, as forged',
      async (token) => {
        const { stripe, gateway } = fakeStripe();
        stripe.checkout.sessions.retrieve.mockRejectedValue(invalidRequest());
        stripe.checkout.sessions.list.mockRejectedValue(invalidRequest());

        await expect(gateway.verifyCheckoutResult(token)).resolves.toBeNull();
      },
    );

    it.each([[''], ['garbage'], ['signed.mock.result']])(
      'does not ask Stripe about %p',
      async (token) => {
        const { stripe, gateway } = fakeStripe();

        await expect(gateway.verifyCheckoutResult(token)).resolves.toBeNull();
        expect(stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
      },
    );

    it('fails when Stripe cannot be reached, rather than call it forged', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.checkout.sessions.retrieve.mockRejectedValue(
        new Error('socket hang up'),
      );

      await expect(gateway.verifyCheckoutResult('cs_test_1')).rejects.toThrow(
        'socket hang up',
      );
    });
  });

  describe('chargeSaved', () => {
    const charge = {
      reference: 'renewal-1',
      paymentMethodId: 'pm_1',
      amount: 9900,
      currency: 'CZK',
    };

    it('charges the saved card without the user, once per renewal', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.paymentIntents.create.mockResolvedValue({
        id: 'pi_2',
        status: 'succeeded',
      });

      await expect(gateway.chargeSaved(charge)).resolves.toEqual({
        outcome: 'SUCCEEDED',
        gatewayPaymentId: 'pi_2',
      });
      expect(stripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 9900,
          currency: 'czk',
          customer: 'cus_1',
          payment_method: 'pm_1',
          off_session: true,
          confirm: true,
        }),
        { idempotencyKey: 'charge-renewal-1' },
      );
    });

    it('fails a declined card with the payment Stripe made', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.paymentIntents.create.mockRejectedValue(
        new Stripe.errors.StripeCardError({
          type: 'card_error',
          message: 'Your card was declined.',
          payment_intent: { id: 'pi_3' } as Stripe.PaymentIntent,
        }),
      );

      await expect(gateway.chargeSaved(charge)).resolves.toEqual({
        outcome: 'FAILED',
        gatewayPaymentId: 'pi_3',
      });
    });

    it('refuses a card that was never saved for renewals', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.paymentMethods.retrieve.mockResolvedValue({
        id: 'pm_1',
        customer: null,
      });

      await expect(gateway.chargeSaved(charge)).rejects.toThrow();
      expect(stripe.paymentIntents.create).not.toHaveBeenCalled();
    });
  });

  describe('refund', () => {
    const refund = { gatewayPaymentId: 'pi_1', amount: 9900, currency: 'CZK' };

    it('returns the payment', async () => {
      const { stripe, gateway } = fakeStripe();

      await gateway.refund(refund);

      expect(stripe.refunds.create).toHaveBeenCalledWith({
        payment_intent: 'pi_1',
        amount: 9900,
      });
    });

    it('takes a payment returned already as returned', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.refunds.create.mockRejectedValue(
        invalidRequest('charge_already_refunded'),
      );

      await expect(gateway.refund(refund)).resolves.toBeUndefined();
    });

    it.each([['seti_1'], ['mock_pi_1']])(
      'has nothing to return for %s, which charged nothing',
      async (gatewayPaymentId) => {
        const { stripe, gateway } = fakeStripe();

        await gateway.refund({ ...refund, gatewayPaymentId });

        expect(stripe.refunds.create).not.toHaveBeenCalled();
      },
    );

    it('lets any other refusal through, for the hourly retry', async () => {
      const { stripe, gateway } = fakeStripe();
      stripe.refunds.create.mockRejectedValue(
        invalidRequest('amount_too_large'),
      );

      await expect(gateway.refund(refund)).rejects.toThrow();
    });
  });
});
