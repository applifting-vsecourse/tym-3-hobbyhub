-- #302, ADR-0044: Najdi parťáka. Swipes, the switch to be in the deck, and the
-- notification of a match.
-- CreateEnum
CREATE TYPE "partner_swipe_direction" AS ENUM ('LIKE', 'PASS');

-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'PARTNER_MATCH';

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "partnerSearchEnabledAt" TIMESTAMP(3),
ADD COLUMN     "partnerShowsGender" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "partner_swipe" (
    "swiperId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "direction" "partner_swipe_direction" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partner_swipe_pkey" PRIMARY KEY ("swiperId","targetId")
);

-- CreateIndex
CREATE INDEX "partner_swipe_targetId_idx" ON "partner_swipe"("targetId");

-- CreateIndex
CREATE INDEX "partner_swipe_swiperId_direction_createdAt_idx" ON "partner_swipe"("swiperId", "direction", "createdAt");

-- AddForeignKey
ALTER TABLE "partner_swipe" ADD CONSTRAINT "partner_swipe_swiperId_fkey" FOREIGN KEY ("swiperId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_swipe" ADD CONSTRAINT "partner_swipe_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A swipe is always about someone else.
ALTER TABLE "partner_swipe" ADD CONSTRAINT "partner_swipe_not_self" CHECK ("swiperId" <> "targetId");
