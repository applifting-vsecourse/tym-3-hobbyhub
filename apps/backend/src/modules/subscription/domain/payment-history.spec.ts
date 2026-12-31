import {
  PAYMENT_KINDS,
  paymentNumber,
  receiptViolations,
  TYPES_OF_KIND,
} from './payment-history';

describe('paymentNumber', () => {
  it('is made of the year and the end of the id', () => {
    expect(
      paymentNumber({
        id: 'cmybj4t5j003dscimq7k3f9q',
        createdAt: new Date('2026-12-30T10:00:00Z'),
        decidedAt: new Date('2026-12-30T10:04:00Z'),
      }),
    ).toBe('HH-2026-7K3F9Q');
  });

  it('takes the year it was paid in, by the clock in Prague', () => {
    expect(
      paymentNumber({
        id: 'cmybj4t5j003dscimq7k3f9q',
        createdAt: new Date('2026-12-31T22:58:00Z'),
        decidedAt: new Date('2026-12-31T23:01:00Z'),
      }),
    ).toBe('HH-2027-7K3F9Q');
  });
});

describe('the kinds of payments', () => {
  it('leave the card check out', () => {
    expect(PAYMENT_KINDS.flatMap((kind) => TYPES_OF_KIND[kind])).toEqual([
      'INITIAL',
      'RENEWAL',
      'EVENT_TOPPING',
      'EVENT_PROMOTION',
    ]);
  });
});

describe('receiptViolations', () => {
  it('confirms money that stayed paid', () => {
    expect(receiptViolations({ status: 'SUCCEEDED' })).toEqual([]);
  });

  it.each(['FAILED', 'REFUND_PENDING', 'REFUNDED', 'PENDING'] as const)(
    'does not confirm a payment that is %s',
    (status) => {
      expect(receiptViolations({ status })).toEqual(['PAYMENT_NOT_PAID']);
    },
  );
});
