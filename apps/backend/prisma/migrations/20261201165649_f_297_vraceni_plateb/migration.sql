-- #297, ADR-0032 (review #310): a payment that went through but pays for
-- nothing — a card verification, a second checkout for a period paid
-- already, a renewal cancelled while it was charged — waits as
-- REFUND_PENDING until the gateway takes the refund, so a refused refund is
-- tried again instead of only logged.
-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'REFUND_PENDING' BEFORE 'REFUNDED';

-- A card verification still never pays for a period, but it is no longer the
-- only payment ever refunded.
ALTER TABLE "payment" DROP CONSTRAINT "payment_verification_refunded";
ALTER TABLE "payment" ADD CONSTRAINT "payment_verification_refunded"
  CHECK (NOT ("type" = 'CARD_VERIFICATION' AND "status" = 'SUCCEEDED'));
