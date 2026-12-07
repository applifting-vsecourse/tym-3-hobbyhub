import { mockCardViolations } from './mock-card';

// ADR-0032: the mock gateway takes only test cards, filled in as a real one.

const TEST_CARDS = ['4242424242424242', '4000000000000002'];
const nextYear = String((new Date().getFullYear() + 1) % 100).padStart(2, '0');
const lastYear = String((new Date().getFullYear() - 1) % 100).padStart(2, '0');
const card = (
  extra: Partial<{ number: string; expiry: string; cvc: string }> = {},
): { number: string; expiry: string; cvc: string } => ({
  number: '4242424242424242',
  expiry: `12/${nextYear}`,
  cvc: '123',
  ...extra,
});

describe('mockCardViolations', () => {
  it('takes a test card with a future expiry and a CVC', () => {
    expect(mockCardViolations(card(), TEST_CARDS)).toEqual([]);
    expect(
      mockCardViolations(card({ number: '4000000000000002' }), TEST_CARDS),
    ).toEqual([]);
  });

  it('refuses a valid card that is no test card', () => {
    // A Luhn-valid Visa number that is not on the list.
    expect(
      mockCardViolations(card({ number: '4111111111111111' }), TEST_CARDS),
    ).toEqual(['NOT_A_TEST_CARD']);
  });

  it.each([
    [
      'a number that fails Luhn',
      { number: '4242424242424241' },
      'INVALID_NUMBER',
    ],
    ['a short number', { number: '4242' }, 'INVALID_NUMBER'],
    ['an expired card', { expiry: `01/${lastYear}` }, 'INVALID_EXPIRY'],
    ['month 13', { expiry: `13/${nextYear}` }, 'INVALID_EXPIRY'],
    ['a two-digit CVC', { cvc: '12' }, 'INVALID_CVC'],
    ['a four-digit CVC on a Visa', { cvc: '1234' }, 'INVALID_CVC'],
    ['letters in the CVC', { cvc: '12a' }, 'INVALID_CVC'],
  ])('refuses %s', (_name, extra, violation) => {
    expect(mockCardViolations(card(extra), TEST_CARDS)).toEqual([violation]);
  });

  it('reports every problem at once', () => {
    expect(
      mockCardViolations({ number: '1', expiry: 'x', cvc: '' }, TEST_CARDS),
    ).toEqual(['INVALID_NUMBER', 'INVALID_EXPIRY', 'INVALID_CVC']);
  });
});
