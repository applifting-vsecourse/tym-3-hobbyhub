-- DropIndex
DROP INDEX "event_status_visibility_startAt_idx";

-- CreateIndex
CREATE INDEX "event_status_visibility_endAt_startAt_idx" ON "event"("status", "visibility", "endAt", "startAt");
