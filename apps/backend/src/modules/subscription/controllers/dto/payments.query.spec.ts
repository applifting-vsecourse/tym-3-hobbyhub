import { subscriptionsValidationPipe } from '@/modules/subscription/controllers/subscriptions-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { PaymentsQuery } from './payments.query';

const validate = (query: Record<string, unknown>): Promise<PaymentsQuery> =>
  subscriptionsValidationPipe.transform(query, {
    type: 'query',
    metatype: PaymentsQuery,
  }) as Promise<PaymentsQuery>;

describe('PaymentsQuery', () => {
  it('starts with the first page of everything', async () => {
    await expect(validate({})).resolves.toEqual({ limit: 20, offset: 0 });
  });

  it('reads the filter and the page from text', async () => {
    await expect(
      validate({ kind: 'TOPPING', year: '2026', limit: '3', offset: '20' }),
    ).resolves.toEqual({ kind: 'TOPPING', year: 2026, limit: 3, offset: 20 });
  });

  it.each([
    ['an unknown kind', { kind: 'CARD_VERIFICATION' }],
    ['a year before the app', { year: '1999' }],
    ['a year that is no number', { year: 'last' }],
    ['a page too long', { limit: '500' }],
    ['a page before the first', { offset: '-1' }],
    ["someone else's payments", { userId: 'u2' }],
  ])('refuses %s', async (_name, query) => {
    await expect(validate(query)).rejects.toBeInstanceOf(BadRequestException);
  });
});
