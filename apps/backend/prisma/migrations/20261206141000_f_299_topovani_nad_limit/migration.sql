-- #299, ADR-0038: topping an event over the monthly limit, paid for one by one.

-- AlterEnum
ALTER TYPE "PaymentType" ADD VALUE 'EVENT_TOPPING';

-- AlterTable
ALTER TABLE "event_topping" ADD COLUMN     "paymentId" TEXT;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "eventId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "event_topping_paymentId_key" ON "event_topping"("paymentId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_topping" ADD CONSTRAINT "event_topping_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- The event is set only on a payment for topping it; it may go null later,
-- when the event is deleted with its organizer's account. `type` is compared
-- as text: the enum value added above cannot be used in this transaction.
ALTER TABLE "payment" ADD CONSTRAINT "payment_event_when_topping"
  CHECK ("eventId" IS NULL OR "type"::text = 'EVENT_TOPPING');

-- A paid topping pays for no period of premium: the period is set exactly on
-- a paid payment for premium.
ALTER TABLE "payment" DROP CONSTRAINT "payment_period_when_paid";
ALTER TABLE "payment" ADD CONSTRAINT "payment_period_when_paid"
  CHECK (
    ("status" = 'SUCCEEDED' AND "type"::text IN ('INITIAL', 'RENEWAL')) = ("periodStart" IS NOT NULL)
    AND ("periodStart" IS NULL) = ("periodEnd" IS NULL)
    AND ("periodEnd" IS NULL OR "periodEnd" > "periodStart")
  );
