-- People with premium hear about a freed seat 15 minutes before the others; the
-- notice for the others waits here until the poller sends it and deletes the row.
-- CreateTable
CREATE TABLE "free_spot_notice" (
    "eventId" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "skippedUserIds" TEXT[],

    CONSTRAINT "free_spot_notice_pkey" PRIMARY KEY ("eventId")
);

-- CreateIndex
CREATE INDEX "free_spot_notice_dueAt_idx" ON "free_spot_notice"("dueAt");

-- AddForeignKey
ALTER TABLE "free_spot_notice" ADD CONSTRAINT "free_spot_notice_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

