-- #298, ADR-0037: an organizer with premium tops an event, at most once per
-- event; first in the lists until the event starts.

-- CreateTable
CREATE TABLE "event_topping" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_topping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "event_topping_eventId_key" ON "event_topping"("eventId");

-- CreateIndex
CREATE INDEX "event_topping_userId_createdAt_idx" ON "event_topping"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "event_topping" ADD CONSTRAINT "event_topping_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_topping" ADD CONSTRAINT "event_topping_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
