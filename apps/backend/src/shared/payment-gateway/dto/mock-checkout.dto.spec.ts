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
  const CARD = {
    session: 's',
    cardNumber: '4242424242424242',
    expiry: '12/30',
    cvc: '123',
  };

  it('accepts a session and a card filled in', async () => {
    await expect(validate(CARD)).resolves.toMatchObject({
      cardNumber: '4242424242424242',
      expiry: '12/30',
      cvc: '123',
    });
  });

  it.each([
    ['no card', { session: 's' }],
    ['spaces in the number', { ...CARD, cardNumber: '4242 4242 4242 4242' }],
    ['letters', { ...CARD, cardNumber: '42424242424242ab' }],
    ['no expiry', { ...CARD, expiry: undefined }],
    ['an expiry without a slash', { ...CARD, expiry: '1230' }],
    ['a four-digit year', { ...CARD, expiry: '12/2030' }],
    ['no CVC', { ...CARD, cvc: undefined }],
    ['a CVC of five digits', { ...CARD, cvc: '12345' }],
    ['no session', { ...CARD, session: undefined }],
    ['an amount', { ...CARD, amount: 1 }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
