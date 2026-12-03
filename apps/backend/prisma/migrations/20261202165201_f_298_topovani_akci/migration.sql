-- #298, ADR-0034: an organizer with premium tops an event, at most once per
-- event; first in the lists until the event starts.

-- CreateTable
CREATE TABLE "event_promotion" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_promotion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_promotion_eventId_key" ON "event_promotion"("eventId");

-- CreateIndex
CREATE INDEX "event_promotion_userId_createdAt_idx" ON "event_promotion"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "event_promotion" ADD CONSTRAINT "event_promotion_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_promotion" ADD CONSTRAINT "event_promotion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
