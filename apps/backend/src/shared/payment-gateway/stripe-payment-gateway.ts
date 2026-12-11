import * as Stripe from 'stripe';
import {
  ChargeRequest,
  ChargeResult,
  Checkout,
  CheckoutRequest,
  CheckoutResult,
  PaymentGateway,
  RefundRequest,
} from './payment-gateway';

// ADR-0045: the payments go through Stripe Checkout in test mode. The user
// pays on Stripe's own page; the backend never sees the card and learns the
// result by asking Stripe, so nothing the browser brings back is trusted.
//
// The way back carries an id, never a result:
// - paid: `checkout=cs_…`, the Checkout Session (Stripe fills it in itself);
// - "back" on Stripe's page: `checkout=cus_…`, the Customer made for this
//   checkout, since Stripe fills no session id into the cancel URL. The
//   gateway finds the session by it and expires it, so it cannot be paid after
//   the app has called it cancelled.

/** The part of the Stripe client the gateway uses; a fake in the tests. */
export type StripeClient = Pick<
  Stripe,
  'customers' | 'checkout' | 'paymentIntents' | 'paymentMethods' | 'refunds'
>;

// Stripe's own limit is 30 minutes to 24 hours; the mock's checkout lives an
// hour too.
const CHECKOUT_TTL_MS = 60 * 60 * 1000;

// Where the card the user filled in is, in the session as retrieved.
const SESSION_EXPAND = [
  'payment_intent.payment_method',
  'setup_intent.payment_method',
];

const withQuery = (url: string, key: string, value: string): string =>
  `${url}${url.includes('?') ? '&' : '?'}${key}=${value}`;

const idOf = (
  value: string | { id: string } | null | undefined,
): string | null => (typeof value === 'string' ? value : (value?.id ?? null));

const cardOf = (
  paymentMethod: string | Stripe.PaymentMethod | null | undefined,
): { id: string | null; last4: string | null } => ({
  id: idOf(paymentMethod),
  last4:
    typeof paymentMethod === 'object'
      ? (paymentMethod?.card?.last4 ?? null)
      : null,
});

/** The result of a session, or null while it is not decided. */
export const checkoutResultOf = (
  session: Stripe.Checkout.Session,
): CheckoutResult | null => {
  const reference = session.client_reference_id;
  if (!reference) return null;
  const nothing = {
    checkoutId: session.id,
    reference,
    gatewayPaymentId: null,
    paymentMethodId: null,
    cardLast4: null,
  };
  if (session.status === 'expired') {
    return { ...nothing, outcome: 'CANCELLED' };
  }
  if (session.status !== 'complete') return null;

  // A card check (ADR-0045): Stripe's minimum for CZK is 15 Kč, so the card
  // is saved without a charge. The SetupIntent stands in for the payment, and
  // its "refund" returns nothing.
  if (session.mode === 'setup') {
    const setup = session.setup_intent;
    if (typeof setup !== 'object' || setup?.status !== 'succeeded') return null;
    const card = cardOf(setup.payment_method);
    return {
      ...nothing,
      outcome: 'SUCCEEDED',
      gatewayPaymentId: setup.id,
      paymentMethodId: card.id,
      cardLast4: card.last4,
    };
  }

  if (session.payment_status !== 'paid') return null;
  const payment = session.payment_intent;
  const card = cardOf(
    typeof payment === 'object' ? payment?.payment_method : null,
  );
  return {
    ...nothing,
    outcome: 'SUCCEEDED',
    gatewayPaymentId: idOf(payment),
    paymentMethodId: card.id,
    cardLast4: card.last4,
  };
};

const isInvalidRequest = (error: unknown): boolean =>
  error instanceof Stripe.errors.StripeInvalidRequestError;

export class StripePaymentGateway extends PaymentGateway {
  constructor(private readonly stripe: StripeClient) {
    super();
  }

  async createCheckout(
    request: CheckoutRequest,
    now: Date = new Date(),
  ): Promise<Checkout> {
    const isCardCheck = request.purpose === 'CARD_VERIFICATION';
    const currency = request.currency.toLowerCase();
    const metadata = { reference: request.reference };
    // One per checkout: the cancel URL names it (see the top of the file),
    // and the card is saved to it for the renewals.
    const customer = await this.stripe.customers.create({ metadata });
    const session = await this.stripe.checkout.sessions.create({
      mode: isCardCheck ? 'setup' : 'payment',
      customer: customer.id,
      client_reference_id: request.reference,
      metadata,
      // Only a card: it is decided at once, and renewals charge it. Klarna and
      // the like are paid later, which only a webhook would learn.
      allowed_payment_method_types: ['card'],
      locale: 'auto',
      expires_at: Math.floor((now.getTime() + CHECKOUT_TTL_MS) / 1000),
      // Stripe puts in the session id; the braces must stay as they are.
      success_url: withQuery(
        request.returnUrl,
        'checkout',
        '{CHECKOUT_SESSION_ID}',
      ),
      cancel_url: withQuery(request.returnUrl, 'checkout', customer.id),
      ...(isCardCheck
        ? {
            currency,
            custom_text: { submit: { message: request.description } },
            setup_intent_data: { metadata },
          }
        : {
            line_items: [
              {
                quantity: 1,
                price_data: {
                  currency,
                  unit_amount: request.amount,
                  product_data: { name: request.description },
                },
              },
            ],
            payment_intent_data: {
              metadata,
              // Premium renews from the same card; a topping or a promotion
              // is paid once.
              ...(request.purpose === 'PREMIUM'
                ? { setup_future_usage: 'off_session' as const }
                : {}),
            },
          }),
    });
    if (!session.url) throw new Error('Stripe gave no checkout page');
    return { checkoutId: session.id, redirectUrl: session.url };
  }

  async verifyCheckoutResult(token: string): Promise<CheckoutResult | null> {
    try {
      if (token.startsWith('cs_')) {
        return checkoutResultOf(
          await this.stripe.checkout.sessions.retrieve(token, {
            expand: SESSION_EXPAND,
          }),
        );
      }
      if (token.startsWith('cus_')) return await this.cancelled(token);
      return null;
    } catch (error) {
      // A made-up or foreign id; an unreachable Stripe is an error, not a
      // forged result.
      if (isInvalidRequest(error)) return null;
      throw error;
    }
  }

  async chargeSaved(request: ChargeRequest): Promise<ChargeResult> {
    const paymentMethod = await this.stripe.paymentMethods.retrieve(
      request.paymentMethodId,
    );
    const customer = idOf(paymentMethod.customer);
    if (!customer) throw new Error('The card is not saved for renewals');
    try {
      const payment = await this.stripe.paymentIntents.create(
        {
          amount: request.amount,
          currency: request.currency.toLowerCase(),
          customer,
          payment_method: paymentMethod.id,
          allowed_payment_method_types: ['card'],
          off_session: true,
          confirm: true,
          metadata: { reference: request.reference },
        },
        // The same renewal charged twice is charged once.
        { idempotencyKey: `charge-${request.reference}` },
      );
      return {
        outcome: payment.status === 'succeeded' ? 'SUCCEEDED' : 'FAILED',
        gatewayPaymentId: payment.id,
      };
    } catch (error) {
      // Declined: Stripe made the payment and says so in the error.
      if (
        error instanceof Stripe.errors.StripeCardError &&
        error.payment_intent
      ) {
        return { outcome: 'FAILED', gatewayPaymentId: error.payment_intent.id };
      }
      throw error;
    }
  }

  async refund(request: RefundRequest): Promise<void> {
    if (request.amount <= 0) throw new Error('Nothing to refund');
    // A card check charged nothing (see `checkoutResultOf`), nor did the mock
    // gateway, whose refunds may still wait from before Stripe was set up.
    if (/^(seti_|mock_)/.test(request.gatewayPaymentId)) return;
    try {
      await this.stripe.refunds.create({
        payment_intent: request.gatewayPaymentId,
        amount: request.amount,
      });
    } catch (error) {
      // Tried again after an answer that got lost: it is back already.
      if (
        isInvalidRequest(error) &&
        (error as Stripe.errors.StripeInvalidRequestError).code ===
          'charge_already_refunded'
      ) {
        return;
      }
      throw error;
    }
  }

  /**
   * The user went back from Stripe's page. The checkout is expired first, so
   * the answer stays true: a session paid meanwhile is reported paid.
   */
  private async cancelled(customer: string): Promise<CheckoutResult | null> {
    const [session] = (
      await this.stripe.checkout.sessions.list({ customer, limit: 1 })
    ).data;
    if (!session) return null;
    if (session.status === 'open') {
      try {
        await this.stripe.checkout.sessions.expire(session.id);
      } catch (error) {
        // Paid or expired a moment ago; what it is now is read below.
        if (!isInvalidRequest(error)) throw error;
      }
    }
    return checkoutResultOf(
      await this.stripe.checkout.sessions.retrieve(session.id, {
        expand: SESSION_EXPAND,
      }),
    );
  }
}
