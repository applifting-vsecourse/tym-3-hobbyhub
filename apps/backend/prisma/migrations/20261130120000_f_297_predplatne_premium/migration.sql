-- #297, ADR-0032: HobbyHub Premium, a monthly subscription paid through a
-- payment gateway (for now the mock one), and the payments made for it.

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PaymentType" AS ENUM ('INITIAL', 'RENEWAL', 'CARD_VERIFICATION');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateTable
CREATE TABLE "subscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "paymentMethodId" VARCHAR(100),
    "paymentMethodLast4" VARCHAR(4),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "PaymentType" NOT NULL,
    "status" "PaymentStatus" NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "gatewayCheckoutId" VARCHAR(100),
    "gatewayPaymentId" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_userId_key" ON "subscription"("userId");

-- CreateIndex
CREATE INDEX "subscription_status_currentPeriodEnd_idx" ON "subscription"("status", "currentPeriodEnd");

-- CreateIndex
CREATE INDEX "payment_userId_createdAt_idx" ON "payment"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A period ends after it starts.
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_period"
  CHECK ("currentPeriodEnd" > "currentPeriodStart");

-- Amounts are in haléře; nothing is ever charged for free.
ALTER TABLE "payment" ADD CONSTRAINT "payment_amount_positive"
  CHECK ("amount" > 0);

-- A paid payment says which month it paid for, and nothing else does.
ALTER TABLE "payment" ADD CONSTRAINT "payment_period_when_paid"
  CHECK (
    ("status" = 'SUCCEEDED') = ("periodStart" IS NOT NULL)
    AND ("periodStart" IS NULL) = ("periodEnd" IS NULL)
    AND ("periodEnd" IS NULL OR "periodEnd" > "periodStart")
  );

-- A payment is decided exactly when it is no longer pending.
ALTER TABLE "payment" ADD CONSTRAINT "payment_decided"
  CHECK (("status" = 'PENDING') = ("decidedAt" IS NULL));

-- A card verification is charged only to be refunded: it never pays for a
-- period, and only it is ever refunded.
ALTER TABLE "payment" ADD CONSTRAINT "payment_verification_refunded"
  CHECK (
    ("type" = 'CARD_VERIFICATION') = ("status" = 'REFUNDED')
    OR "status" IN ('PENDING', 'FAILED', 'CANCELLED')
  );
