import { mockPaymentGatewayValidationPipe } from '@/shared/payment-gateway/mock-payment-gateway-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { MockPayDto } from './mock-checkout.dto';

// #297, ADR-0032.

const validate = (body: Record<string, unknown>): Promise<MockPayDto> =>
  mockPaymentGatewayValidationPipe.transform(body, {
    type: 'body',
    metatype: MockPayDto,
  }) as Promise<MockPayDto>;

describe('MockPayDto', () => {
  it('accepts a session and a card number', async () => {
    await expect(
      validate({ session: 's', cardNumber: '4242424242424242' }),
    ).resolves.toMatchObject({ cardNumber: '4242424242424242' });
  });

  it.each([
    ['no card', { session: 's' }],
    [
      'spaces in the number',
      { session: 's', cardNumber: '4242 4242 4242 4242' },
    ],
    ['letters', { session: 's', cardNumber: '42424242424242ab' }],
    ['no session', { cardNumber: '4242424242424242' }],
    ['an amount', { session: 's', cardNumber: '4242424242424242', amount: 1 }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
