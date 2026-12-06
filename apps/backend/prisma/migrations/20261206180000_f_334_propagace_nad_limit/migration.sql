-- #334, ADR-0043: a promotion over the monthly limit is paid for one by one,
-- like a topping over the limit (#299, ADR-0038).

-- AlterEnum
ALTER TYPE "PaymentType" ADD VALUE 'EVENT_PROMOTION';

-- AlterTable
ALTER TABLE "event_promotion" ADD COLUMN     "paymentId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "event_promotion_paymentId_key" ON "event_promotion"("paymentId");

-- AddForeignKey
ALTER TABLE "event_promotion" ADD CONSTRAINT "event_promotion_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- The event is set only on a payment for something done to it: a topping or
-- a promotion; it may go null later, when the event is deleted with its
-- organizer's account. `type` is compared as text: the enum value added
-- above cannot be used in this transaction.
ALTER TABLE "payment" DROP CONSTRAINT "payment_event_when_topping";
ALTER TABLE "payment" ADD CONSTRAINT "payment_event_when_for_event"
  CHECK ("eventId" IS NULL OR "type"::text IN ('EVENT_TOPPING', 'EVENT_PROMOTION'));
