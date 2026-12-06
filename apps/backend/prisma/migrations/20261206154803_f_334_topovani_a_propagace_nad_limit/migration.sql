-- #298, ADR-0037: an organizer with premium tops an event, at most once per
-- event. #299, ADR-0038: a topping over the monthly limit is paid for one by
-- one. #334, ADR-0039: so is a promotion over the monthly limit. One migration
-- for the three, generated against main's schema (rebase-migrations).

-- AlterEnum
ALTER TYPE "PaymentType" ADD VALUE 'EVENT_TOPPING';
ALTER TYPE "PaymentType" ADD VALUE 'EVENT_PROMOTION';

-- AlterTable
ALTER TABLE "event_promotion" ADD COLUMN     "paymentId" TEXT;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "eventId" TEXT;

-- CreateTable
CREATE TABLE "event_topping" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentId" TEXT,

    CONSTRAINT "event_topping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_topping_eventId_key" ON "event_topping"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "event_topping_paymentId_key" ON "event_topping"("paymentId");

-- CreateIndex
CREATE INDEX "event_topping_userId_createdAt_idx" ON "event_topping"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "event_promotion_paymentId_key" ON "event_promotion"("paymentId");

-- AddForeignKey
ALTER TABLE "event_promotion" ADD CONSTRAINT "event_promotion_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_topping" ADD CONSTRAINT "event_topping_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_topping" ADD CONSTRAINT "event_topping_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_topping" ADD CONSTRAINT "event_topping_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- The event is set only on a payment for something done to it: a topping or
-- a promotion; it may go null later, when the event is deleted with its
-- organizer's account. `type` is compared as text: the enum values added
-- above cannot be used in this transaction.
ALTER TABLE "payment" ADD CONSTRAINT "payment_event_when_for_event"
  CHECK ("eventId" IS NULL OR "type"::text IN ('EVENT_TOPPING', 'EVENT_PROMOTION'));

-- A paid topping or promotion pays for no period of premium: the period is
-- set exactly on a paid payment for premium.
ALTER TABLE "payment" DROP CONSTRAINT "payment_period_when_paid";
ALTER TABLE "payment" ADD CONSTRAINT "payment_period_when_paid"
  CHECK (
    ("status" = 'SUCCEEDED' AND "type"::text IN ('INITIAL', 'RENEWAL')) = ("periodStart" IS NOT NULL)
    AND ("periodStart" IS NULL) = ("periodEnd" IS NULL)
    AND ("periodEnd" IS NULL OR "periodEnd" > "periodStart")
  );
