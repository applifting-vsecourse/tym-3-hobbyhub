import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Config } from '@/shared/config/config.service';
import { Injectable } from '@nestjs/common';
import {
  MockCardDetails,
  MockCardViolation,
  mockCardViolations,
} from './mock-card';
import {
  ChargeRequest,
  ChargeResult,
  Checkout,
  CheckoutOutcome,
  CheckoutPurpose,
  CheckoutRequest,
  CheckoutResult,
  PaymentGateway,
  RefundRequest,
} from './payment-gateway';

// #297, ADR-0032: a payment gateway that charges nothing. It behaves like a
// real one (a page of its own, declined cards, charging a saved card later)
// but keeps no state: every checkout and every result travels signed (HMAC),
// so a restart loses nothing and nobody can forge a payment.

/** How each test card behaves, after Stripe's test cards. */
export const MOCK_TEST_CARDS = [
  { number: '4242424242424242', behaviour: 'SUCCEEDS' },
  { number: '4000000000000002', behaviour: 'DECLINED' },
  { number: '4000000000000341', behaviour: 'RENEWALS_FAIL' },
] as const;
export type MockCardBehaviour = (typeof MOCK_TEST_CARDS)[number]['behaviour'];

export const MOCK_CHECKOUT_PATH = '/mock-gateway/checkout';
const CHECKOUT_TTL_MS = 60 * 60 * 1000;
const RESULT_TTL_MS = 24 * 60 * 60 * 1000;

// The saved card carries how it behaves, so a renewal needs no lookup.
const PAYMENT_METHOD_PREFIX: Record<'SUCCEEDS' | 'RENEWALS_FAIL', string> = {
  SUCCEEDS: 'mock_pm_ok_',
  RENEWALS_FAIL: 'mock_pm_renewfail_',
};

type CheckoutClaims = CheckoutRequest & {
  typ: 'checkout';
  checkoutId: string;
  exp: number;
};
type ResultClaims = CheckoutResult & { typ: 'result'; exp: number };

/** What the gateway's own page shows about a checkout. */
export type MockCheckoutView = {
  amount: number;
  currency: string;
  description: string;
  purpose: CheckoutPurpose;
};

const randomId = (prefix: string): string =>
  `${prefix}${randomBytes(12).toString('base64url')}`;

const withQuery = (url: string, key: string, value: string): string =>
  `${url}${url.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(value)}`;

@Injectable()
export class MockPaymentGateway extends PaymentGateway {
  private readonly secret: string;

  constructor(private readonly config: Config) {
    super();
    this.secret = `${config.betterAuthSecret}:mock-payment-gateway`;
  }

  createCheckout(
    request: CheckoutRequest,
    now: Date = new Date(),
  ): Promise<Checkout> {
    const checkoutId = randomId('mock_cs_');
    const token = this.sign<CheckoutClaims>({
      ...request,
      typ: 'checkout',
      checkoutId,
      exp: now.getTime() + CHECKOUT_TTL_MS,
    });
    return Promise.resolve({
      checkoutId,
      redirectUrl: withQuery(
        `${this.config.frontendUrl}${MOCK_CHECKOUT_PATH}`,
        'session',
        token,
      ),
    });
  }

  verifyCheckoutResult(
    token: string,
    now: Date = new Date(),
  ): Promise<CheckoutResult | null> {
    const claims = this.verify<ResultClaims>(token, 'result', now);
    if (!claims) return Promise.resolve(null);
    return Promise.resolve({
      checkoutId: claims.checkoutId,
      reference: claims.reference,
      outcome: claims.outcome,
      gatewayPaymentId: claims.gatewayPaymentId,
      paymentMethodId: claims.paymentMethodId,
      cardLast4: claims.cardLast4,
    });
  }

  chargeSaved(request: ChargeRequest): Promise<ChargeResult> {
    const outcome = request.paymentMethodId.startsWith(
      PAYMENT_METHOD_PREFIX.SUCCEEDS,
    )
      ? 'SUCCEEDED'
      : 'FAILED';
    return Promise.resolve({ outcome, gatewayPaymentId: randomId('mock_pi_') });
  }

  // Nothing was charged, so there is nothing to return; only the request is
  // checked, as a real gateway would.
  refund(request: RefundRequest): Promise<void> {
    if (request.amount <= 0) {
      return Promise.reject(new Error('Nothing to refund'));
    }
    return Promise.resolve();
  }

  // --- The gateway's own page (MockPaymentGatewayController) ---

  /** What the page shows; null for a forged or expired checkout. */
  describeCheckout(
    token: string,
    now: Date = new Date(),
  ): MockCheckoutView | null {
    const claims = this.verify<CheckoutClaims>(token, 'checkout', now);
    if (!claims) return null;
    return {
      amount: claims.amount,
      currency: claims.currency,
      description: claims.description,
      purpose: claims.purpose,
    };
  }

  /**
   * Pays with a card filled in on the gateway's page. Only a test card is
   * taken, and it behaves as MOCK_TEST_CARDS says; anything else is refused
   * with what is wrong, before any result. Returns where the user goes back
   * to, with the signed result; null for a bad checkout.
   */
  pay(
    token: string,
    card: MockCardDetails,
    now: Date = new Date(),
  ): { redirectUrl: string } | { violations: MockCardViolation[] } | null {
    if (!this.verify<CheckoutClaims>(token, 'checkout', now)) return null;
    const violations = mockCardViolations(
      card,
      MOCK_TEST_CARDS.map((testCard) => testCard.number),
    );
    if (violations.length > 0) return { violations };
    const testCard = MOCK_TEST_CARDS.find(
      (candidate) => candidate.number === card.number,
    );
    if (!testCard || testCard.behaviour === 'DECLINED') {
      return this.finish(token, 'FAILED', null, now);
    }
    return this.finish(
      token,
      'SUCCEEDED',
      {
        id: randomId(PAYMENT_METHOD_PREFIX[testCard.behaviour]),
        last4: card.number.slice(-4),
      },
      now,
    );
  }

  /** The user gave up on the gateway's page. */
  cancel(
    token: string,
    now: Date = new Date(),
  ): { redirectUrl: string } | null {
    return this.finish(token, 'CANCELLED', null, now);
  }

  private finish(
    token: string,
    outcome: CheckoutOutcome,
    card: { id: string; last4: string } | null,
    now: Date,
  ): { redirectUrl: string } | null {
    const checkout = this.verify<CheckoutClaims>(token, 'checkout', now);
    if (!checkout) return null;
    const result = this.sign<ResultClaims>({
      typ: 'result',
      checkoutId: checkout.checkoutId,
      reference: checkout.reference,
      outcome,
      gatewayPaymentId: outcome === 'CANCELLED' ? null : randomId('mock_pi_'),
      paymentMethodId: card?.id ?? null,
      cardLast4: card?.last4 ?? null,
      exp: now.getTime() + RESULT_TTL_MS,
    });
    return { redirectUrl: withQuery(checkout.returnUrl, 'checkout', result) };
  }

  private sign<T extends { typ: string }>(claims: T): string {
    const body = Buffer.from(JSON.stringify(claims)).toString('base64url');
    return `${body}.${this.signature(body)}`;
  }

  private verify<T extends { typ: string; exp: number }>(
    token: string,
    typ: T['typ'],
    now: Date,
  ): T | null {
    const [body, signature, ...rest] = token.split('.');
    if (!body || !signature || rest.length > 0) return null;
    const expected = Buffer.from(this.signature(body));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      return null;
    }
    try {
      const claims = JSON.parse(
        Buffer.from(body, 'base64url').toString('utf8'),
      ) as T;
      if (claims.typ !== typ || claims.exp <= now.getTime()) return null;
      return claims;
    } catch {
      return null;
    }
  }

  private signature(body: string): string {
    return createHmac('sha256', this.secret).update(body).digest('base64url');
  }
}
