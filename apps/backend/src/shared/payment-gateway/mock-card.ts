import * as cardValidator from 'card-validator';

// ADR-0032: what the mock gateway's page sends about the card, and whether it
// is a card the mock takes. Checked by `card-validator` as a real gateway
// would (Luhn, expiry in the future, CVC as long as the card type wants);
// the frontend runs the same checks before sending anything.

export type MockCardDetails = {
  // Digits only.
  number: string;
  // "MM/YY".
  expiry: string;
  cvc: string;
};

export type MockCardViolation =
  | 'INVALID_NUMBER'
  | 'INVALID_EXPIRY'
  | 'INVALID_CVC'
  // A valid card that is no test card. The mock runs in production, so it
  // never takes a real card, even to decline it.
  | 'NOT_A_TEST_CARD';

/** What is wrong with the card; empty when the mock may charge it. */
export const mockCardViolations = (
  card: MockCardDetails,
  testCardNumbers: readonly string[],
): MockCardViolation[] => {
  const violations: MockCardViolation[] = [];
  const number = cardValidator.number(card.number);
  if (!number.isValid) violations.push('INVALID_NUMBER');
  else if (!testCardNumbers.includes(card.number)) {
    violations.push('NOT_A_TEST_CARD');
  }
  if (!cardValidator.expirationDate(card.expiry).isValid) {
    violations.push('INVALID_EXPIRY');
  }
  // Without a known card type, a CVC of 3 or 4 digits.
  const cvcLength = number.card?.code.size ?? [3, 4];
  if (!cardValidator.cvv(card.cvc, cvcLength).isValid) {
    violations.push('INVALID_CVC');
  }
  return violations;
};
