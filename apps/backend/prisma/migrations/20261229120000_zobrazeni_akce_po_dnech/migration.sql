-- The statistics of an event for its main organizer: how many times its detail
-- was opened on each day. Only the number, never who.
-- CreateTable
CREATE TABLE "event_daily_views" (
    "eventId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "views" INTEGER NOT NULL,

    CONSTRAINT "event_daily_views_pkey" PRIMARY KEY ("eventId","day")
);

-- AddForeignKey
ALTER TABLE "event_daily_views" ADD CONSTRAINT "event_daily_views_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Not in schema.prisma: a day without a view has no row.
ALTER TABLE "event_daily_views" ADD CONSTRAINT "event_daily_views_positive" CHECK ("views" > 0);
