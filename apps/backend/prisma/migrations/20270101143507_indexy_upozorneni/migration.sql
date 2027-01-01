-- CreateIndex
CREATE INDEX "notification_eventId_type_idx" ON "notification"("eventId", "type");

-- CreateIndex
CREATE INDEX "notification_groupId_idx" ON "notification"("groupId");

-- CreateIndex
CREATE INDEX "notification_actorId_idx" ON "notification"("actorId");
