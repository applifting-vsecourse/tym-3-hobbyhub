import { SubscriptionResponseDto } from './subscription.response.dto';

// #297, ADR-0032, visibility matrix: the saved card never leaves the backend.

describe('SubscriptionResponseDto', () => {
  it('leaves out the saved card', () => {
    const dto = SubscriptionResponseDto.fromDomain({
      isPremium: true,
      subscription: {
        userId: 'u1',
        status: 'ACTIVE',
        currentPeriodStart: new Date('2030-01-15T12:00:00Z'),
        currentPeriodEnd: new Date('2030-02-15T12:00:00Z'),
        cancelAtPeriodEnd: false,
        paymentMethodId: 'mock_pm_ok_secret',
        paymentMethodLast4: '4242',
      },
    });

    expect(JSON.stringify(dto)).not.toContain('mock_pm_ok_secret');
    expect(dto).not.toHaveProperty('paymentMethodId');
    expect(dto).not.toHaveProperty('userId');
    expect(dto).toMatchObject({
      status: 'ACTIVE',
      isPremium: true,
      cardLast4: '4242',
    });
  });

  it('says NONE to someone who never subscribed, with the price', () => {
    expect(
      SubscriptionResponseDto.fromDomain({
        isPremium: false,
        subscription: null,
      }),
    ).toEqual({
      isPremium: false,
      status: 'NONE',
      currentPeriodStart: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      cardLast4: null,
      price: { amount: 9900, currency: 'CZK' },
    });
  });
});
