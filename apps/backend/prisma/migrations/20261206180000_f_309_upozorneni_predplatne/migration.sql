-- #309, ADR-0042: notifications of the owner's own premium.

-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'PREMIUM_PAID';
ALTER TYPE "notification_type" ADD VALUE 'PREMIUM_RENEWED';
ALTER TYPE "notification_type" ADD VALUE 'PREMIUM_RENEWAL_FAILED';
ALTER TYPE "notification_type" ADD VALUE 'PREMIUM_ENDING';
ALTER TYPE "notification_type" ADD VALUE 'PREMIUM_CARD_CHANGED';

-- AlterTable: the period end the "premium ends soon" notice went out for.
ALTER TABLE "subscription" ADD COLUMN "endingNoticeFor" TIMESTAMP(3);
