import { receiptOf, ReceiptPayer } from './payment-receipt';
import { Payment } from './subscription';

const payment = (extra: Partial<Payment> = {}): Payment => ({
  id: 'cmybj4t5j003dscimq7k3f9q',
  userId: 'u1',
  type: 'RENEWAL',
  status: 'SUCCEEDED',
  amount: 9900,
  currency: 'CZK',
  periodStart: new Date('2026-12-30T10:00:00Z'),
  periodEnd: new Date('2027-01-30T10:00:00Z'),
  createdAt: new Date('2026-12-30T10:00:00Z'),
  // Four minutes at the gateway.
  decidedAt: new Date('2026-12-30T10:04:00Z'),
  cardLast4: '4242',
  event: null,
  ...extra,
});

const payer: ReceiptPayer = {
  name: 'Žofie Příkladná',
  email: 'zofie@example.com',
  language: 'CS',
};

// Intl puts no-break spaces between the parts.
const plain = (value: string): string => value.replace(/\s/g, ' ');
const rowsOf = (...args: Parameters<typeof receiptOf>): string[] =>
  receiptOf(...args).rows.map(({ label, value }) =>
    plain(`${label}: ${value}`),
  );

describe('receiptOf', () => {
  it('says who paid, when, how, for what and how much', () => {
    const receipt = receiptOf(payment(), payer);

    expect(rowsOf(payment(), payer)).toEqual([
      'Na jméno: Žofie Příkladná',
      'E-mail: zofie@example.com',
      'Kdy: 30. 12. 2026 11:04',
      'Jak: kartou končící 4242',
      'Za co: HobbyHub Premium na měsíc',
      'Období: 30. 12. 2026 – 30. 1. 2027',
    ]);
    expect(plain(receipt.total.value)).toBe('99 Kč');
    expect(receipt.fileName).toBe('hobbyhub-potvrzeni-HH-2026-7K3F9Q.pdf');
  });

  // ADR-0045: no money moves yet, and nobody may take this for an invoice.
  it('says it was a test and no tax document, in both languages', () => {
    const czech = receiptOf(payment(), payer);
    const english = receiptOf(payment(), { ...payer, language: 'EN' });

    expect(czech.testNotice).toMatch(/Testovací platba/);
    expect(czech.footnote).toBe('Tohle není daňový doklad.');
    expect(english.testNotice).toMatch(/Test payment/);
    expect(english.footnote).toBe('This is not a tax document.');
  });

  it('names the event of a topping or a promotion, which has no period', () => {
    const event = {
      id: 'e1',
      title: 'Úterní florbal',
      startAt: new Date('2027-01-05T17:00:00Z'),
    };
    const once = { periodStart: null, periodEnd: null, event };

    expect(rowsOf(payment({ ...once, type: 'EVENT_TOPPING' }), payer)).toEqual(
      expect.arrayContaining(['Za co: Topování akce Úterní florbal']),
    );
    expect(
      rowsOf(payment({ ...once, type: 'EVENT_PROMOTION' }), payer).join('\n'),
    ).not.toMatch(/Období/);
  });

  it('does without an event that is gone and a card nobody wrote down', () => {
    expect(
      rowsOf(
        payment({
          type: 'EVENT_PROMOTION',
          periodStart: null,
          periodEnd: null,
          cardLast4: null,
        }),
        payer,
      ),
    ).toEqual(expect.arrayContaining(['Jak: kartou', 'Za co: Propagace akce']));
  });
});
