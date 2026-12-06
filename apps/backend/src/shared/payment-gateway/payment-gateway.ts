// #297, ADR-0032: what the app needs from a payment gateway. The mock one is
// the only implementation for now; a real one (Stripe, GoPay, …) is another
// class behind the same token, plus a webhook calling the same decision.

// What the user pays for, which the gateway's page names in the user's
// language. A card check is charged only to check the card, and refunded
// right after; the page says so. #299: topping an event over the limit,
// #334: promoting one over the limit.
export type CheckoutPurpose =
  | 'PREMIUM'
  | 'CARD_VERIFICATION'
  | 'EVENT_TOPPING'
  | 'EVENT_PROMOTION';

export type CheckoutRequest = {
  // Our id of the payment, handed back with the result.
  reference: string;
  // In the smallest unit of the currency (haléře).
  amount: number;
  currency: string;
  description: string;
  purpose: CheckoutPurpose;
  // Where the gateway sends the user back, with the signed result.
  returnUrl: string;
};

export type Checkout = {
  checkoutId: string;
  // The gateway's page the user is sent to.
  redirectUrl: string;
};

export type CheckoutOutcome = 'SUCCEEDED' | 'FAILED' | 'CANCELLED';

export type CheckoutResult = {
  checkoutId: string;
  reference: string;
  outcome: CheckoutOutcome;
  gatewayPaymentId: string | null;
  // The saved card the renewals are charged to; set on a paid checkout.
  paymentMethodId: string | null;
  // Its last four digits, to show the owner which card it is.
  cardLast4: string | null;
};

export type ChargeRequest = {
  reference: string;
  paymentMethodId: string;
  amount: number;
  currency: string;
};

export type RefundRequest = {
  gatewayPaymentId: string;
  amount: number;
  currency: string;
};

export type ChargeResult = {
  outcome: 'SUCCEEDED' | 'FAILED';
  gatewayPaymentId: string;
};

/** The Nest token too: inject `PaymentGateway`, get the configured one. */
export abstract class PaymentGateway {
  /** Starts a payment the user finishes on the gateway's page. */
  abstract createCheckout(request: CheckoutRequest): Promise<Checkout>;

  /**
   * The result the gateway sent back with the user, if it is genuine. Null
   * for anything forged, garbled or expired.
   */
  abstract verifyCheckoutResult(token: string): Promise<CheckoutResult | null>;

  /** Charges a saved card without the user (renewals). */
  abstract chargeSaved(request: ChargeRequest): Promise<ChargeResult>;

  /** Returns a payment in full (a card verification). */
  abstract refund(request: RefundRequest): Promise<void>;
}
