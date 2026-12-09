-- #300, ADR-0034: propagace akce lidem, které by mohla zajímat. Každá akce
-- nejvýš jednou (unikátní eventId); příjemci jsou vlastní tabulka, protože
-- z ní se počítá strop propagací na člověka. E-mail nově může vypršet
-- (validUntil) nebo být stažen, dokud čeká ve frontě.

-- AlterEnum

ALTER TYPE "EmailSkipReason" ADD VALUE 'EXPIRED';
ALTER TYPE "EmailSkipReason" ADD VALUE 'WITHDRAWN';

-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'EVENT_PROMOTED';

-- AlterTable
ALTER TABLE "email_delivery" ADD COLUMN     "validUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "event_promotion" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eventId" TEXT NOT NULL,
    "promoterId" TEXT NOT NULL,

    CONSTRAINT "event_promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_promotion_recipient" (
    "promotionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_promotion_recipient_pkey" PRIMARY KEY ("promotionId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_promotion_eventId_key" ON "event_promotion"("eventId");

-- CreateIndex
CREATE INDEX "event_promotion_promoterId_createdAt_idx" ON "event_promotion"("promoterId", "createdAt");

-- CreateIndex
CREATE INDEX "event_promotion_recipient_userId_createdAt_idx" ON "event_promotion_recipient"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "event_promotion" ADD CONSTRAINT "event_promotion_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_promotion" ADD CONSTRAINT "event_promotion_promoterId_fkey" FOREIGN KEY ("promoterId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_promotion_recipient" ADD CONSTRAINT "event_promotion_recipient_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "event_promotion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_promotion_recipient" ADD CONSTRAINT "event_promotion_recipient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

