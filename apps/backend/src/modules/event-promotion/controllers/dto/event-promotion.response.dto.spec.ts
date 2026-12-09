import { EventPromotionStateResponseDto } from './event-promotion.response.dto';

// Visibility matrix (#300): the organizer gets numbers, never people.
describe('EventPromotionStateResponseDto', () => {
  it('carries nothing about the people it reaches but how many', () => {
    const response = EventPromotionStateResponseDto.fromDomain({
      promotedAt: null,
      recipients: { size: 'FEW', count: null },
      violations: [],
      limit: 3,
      remaining: 3,
      periodEndsAt: new Date('2030-02-01T12:00:00Z'),
      paid: {
        price: { amount: 2900, currency: 'CZK' },
        limit: 3,
        remaining: 3,
        violations: ['INCLUDED_PROMOTION_LEFT'],
      },
      // What a careless mapping would let through.
      ...({ recipientIds: ['u2'] } as object),
    });

    expect(Object.keys(response).sort()).toEqual([
      'limit',
      'paid',
      'periodEndsAt',
      'promotedAt',
      'recipients',
      'remaining',
      'violations',
    ]);
    expect(response.recipients).toEqual({ size: 'FEW', count: null });
  });
});
