-- #320, ADR-0039: groups of people outside the app on an event ("3× muž, 25 let"),
-- counted in the composition of the participants.

-- CreateTable
CREATE TABLE "event_external_group" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "gender" "gender" NOT NULL,
    "age" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "event_external_group_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_external_group_eventId_idx" ON "event_external_group"("eventId");

-- AddForeignKey
ALTER TABLE "event_external_group" ADD CONSTRAINT "event_external_group_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same limits as the domain (EXTERNAL_GROUP_* in event.ts). That a group's people
-- fit into the event's seats outside the app is the app's rule, checked under
-- the event's lock.
ALTER TABLE "event_external_group" ADD CONSTRAINT "event_external_group_count_range" CHECK ("count" BETWEEN 1 AND 500);
ALTER TABLE "event_external_group" ADD CONSTRAINT "event_external_group_age_range" CHECK ("age" BETWEEN 18 AND 99);
