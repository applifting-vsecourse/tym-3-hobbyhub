import {
  paymentNumber,
  PAYMENTS_TIME_ZONE,
  settledAt,
} from './payment-history';
import { Payment } from './subscription';

// ADR-0058: what the confirmation of a payment says, in the reader's language.
// Not a tax document: that needs who sells it, which the terms do not name yet.

export type ReceiptLanguage = 'CS' | 'EN';

export type ReceiptPayer = {
  name: string;
  email: string;
  language: ReceiptLanguage;
};

/** The words of the document; how it looks is the renderer's. */
export type Receipt = {
  number: string;
  title: string;
  /** Said first: nothing was really charged (ADR-0045). */
  testNotice: string;
  rows: { label: string; value: string }[];
  total: { label: string; value: string };
  footnote: string;
  fileName: string;
};

const LOCALES: Record<ReceiptLanguage, string> = { CS: 'cs-CZ', EN: 'en-GB' };

const TEXTS = {
  CS: {
    title: 'Potvrzení o platbě',
    testNotice: 'Testovací platba. Ve skutečnosti se nic nestrhlo.',
    payer: 'Na jméno',
    email: 'E-mail',
    paidAt: 'Kdy',
    card: 'Jak',
    byCard: (last4: string) => `kartou končící ${last4}`,
    byUnknownCard: 'kartou',
    what: 'Za co',
    period: 'Období',
    total: 'Zaplaceno',
    footnote: 'Tohle není daňový doklad.',
    file: 'potvrzeni',
    subscription: 'HobbyHub Premium na měsíc',
    topping: 'Topování akce',
    promotion: 'Propagace akce',
  },
  EN: {
    title: 'Payment confirmation',
    testNotice: 'Test payment. Nothing was really charged.',
    payer: 'Name',
    email: 'Email',
    paidAt: 'When',
    card: 'How',
    byCard: (last4: string) => `by card ending ${last4}`,
    byUnknownCard: 'by card',
    what: 'For',
    period: 'Period',
    total: 'Paid',
    footnote: 'This is not a tax document.',
    file: 'confirmation',
    subscription: 'HobbyHub Premium for a month',
    topping: 'Topping of the event',
    promotion: 'Promotion of the event',
  },
} as const;

export const receiptOf = (payment: Payment, payer: ReceiptPayer): Receipt => {
  const text = TEXTS[payer.language];
  const locale = LOCALES[payer.language];
  const format = (date: Date, options: Intl.DateTimeFormatOptions): string =>
    new Intl.DateTimeFormat(locale, {
      ...options,
      timeZone: PAYMENTS_TIME_ZONE,
    }).format(date);
  const day = (date: Date): string => format(date, { dateStyle: 'medium' });
  const number = paymentNumber(payment);
  // The event may be gone by now; the payment stays.
  const about = payment.event ? ` ${payment.event.title}` : '';
  const what =
    payment.type === 'EVENT_TOPPING'
      ? `${text.topping}${about}`
      : payment.type === 'EVENT_PROMOTION'
        ? `${text.promotion}${about}`
        : text.subscription;

  return {
    number,
    title: text.title,
    testNotice: text.testNotice,
    rows: [
      { label: text.payer, value: payer.name },
      { label: text.email, value: payer.email },
      {
        label: text.paidAt,
        value: format(settledAt(payment), {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      },
      {
        label: text.card,
        value: payment.cardLast4
          ? text.byCard(payment.cardLast4)
          : text.byUnknownCard,
      },
      { label: text.what, value: what },
      ...(payment.periodStart && payment.periodEnd
        ? [
            {
              label: text.period,
              value: `${day(payment.periodStart)} – ${day(payment.periodEnd)}`,
            },
          ]
        : []),
    ],
    total: {
      label: text.total,
      value: new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: payment.currency,
        maximumFractionDigits: payment.amount % 100 === 0 ? 0 : 2,
      }).format(payment.amount / 100),
    },
    footnote: text.footnote,
    fileName: `hobbyhub-${text.file}-${number}.pdf`,
  };
};
