import { subscriptionsValidationPipe } from '@/modules/subscription/controllers/subscriptions-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { CompleteCheckoutDto } from './checkout.dto';

// #297, ADR-0032.

const validate = (
  body: Record<string, unknown>,
): Promise<CompleteCheckoutDto> =>
  subscriptionsValidationPipe.transform(body, {
    type: 'body',
    metatype: CompleteCheckoutDto,
  }) as Promise<CompleteCheckoutDto>;

describe('CompleteCheckoutDto', () => {
  it('accepts the signed result', async () => {
    await expect(validate({ result: 'body.sig' })).resolves.toMatchObject({
      result: 'body.sig',
    });
  });

  it.each([
    ['no result', {}],
    ['an empty result', { result: '' }],
    ['a result too long', { result: 'x'.repeat(4001) }],
    // The user comes from the session, the outcome from the signed result.
    ['a user', { result: 'body.sig', userId: 'u2' }],
    ['an outcome', { result: 'body.sig', outcome: 'SUCCEEDED' }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
