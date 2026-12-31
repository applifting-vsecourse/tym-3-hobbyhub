import { Payment, PaymentType } from './subscription';

// ADR-0058: the person's own payments, as they look for them.

export const PAYMENTS_DEFAULT_LIMIT = 20;
export const PAYMENTS_MAX_LIMIT = 50;

// The first year anyone could pay in; the filter takes none before it.
export const PAYMENTS_FIRST_YEAR = 2026;
export const PAYMENTS_LAST_YEAR = 2100;

/** The day of a payment is the one in Prague, not on the server. */
export const PAYMENTS_TIME_ZONE = 'Europe/Prague';

/** What a payment was for, as the filter offers it. */
export const PAYMENT_KINDS = ['SUBSCRIPTION', 'TOPPING', 'PROMOTION'] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

// A card check is no payment for anything, so no kind holds it.
export const TYPES_OF_KIND: Record<PaymentKind, readonly PaymentType[]> = {
  SUBSCRIPTION: ['INITIAL', 'RENEWAL'],
  TOPPING: ['EVENT_TOPPING'],
  PROMOTION: ['EVENT_PROMOTION'],
};

export type PaymentFilter = { kind?: PaymentKind; year?: number };

export type PaymentPage = {
  items: Payment[];
  /** All that match the filter. */
  total: number;
  /** The years the person paid in, the latest first, whatever the filter. */
  years: number[];
};

const yearOf = (date: Date): string =>
  new Intl.DateTimeFormat('en', {
    year: 'numeric',
    timeZone: PAYMENTS_TIME_ZONE,
  }).format(date);

/**
 * When the money went, or was refused: the gateway decides a payment once,
 * minutes after the person left for it.
 */
export const settledAt = ({
  decidedAt,
  createdAt,
}: Pick<Payment, 'decidedAt' | 'createdAt'>): Date => decidedAt ?? createdAt;

/**
 * What the person reads out when they ask about a payment: "HH-2026-7K3F9Q".
 * Made of the id, whose end is random, so it says nothing of how many payments
 * there are.
 */
export const paymentNumber = (
  payment: Pick<Payment, 'id' | 'decidedAt' | 'createdAt'>,
): string =>
  `HH-${yearOf(settledAt(payment))}-${payment.id.slice(-6).toUpperCase()}`;

export type ReceiptViolation = 'PAYMENT_NOT_PAID';

/** Only money that stayed paid is confirmed: not refused, not returned. */
export const receiptViolations = (
  payment: Pick<Payment, 'status'>,
): ReceiptViolation[] =>
  payment.status === 'SUCCEEDED' ? [] : ['PAYMENT_NOT_PAID'];
