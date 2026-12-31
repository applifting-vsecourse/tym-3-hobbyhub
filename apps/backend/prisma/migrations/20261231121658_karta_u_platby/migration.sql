-- ADR-0058: poslední čtyři číslice karty u platby. Starší platby je neznají.
-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "cardLast4" VARCHAR(4);

ALTER TABLE "payment"
  ADD CONSTRAINT "payment_card_last4_digits" CHECK ("cardLast4" ~ '^[0-9]{4}$');
