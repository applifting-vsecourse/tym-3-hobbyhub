-- #301, ADR-0035: the columns exist since the first migration, only nobody used
-- them. An invite link belongs to a private event, and a private event to no
-- group (the group's own events are GROUP_ONLY).
ALTER TABLE "event" ADD CONSTRAINT "event_invite_token_private_only"
  CHECK ("inviteToken" IS NULL OR "visibility" = 'PRIVATE');
ALTER TABLE "event" ADD CONSTRAINT "event_private_without_group"
  CHECK ("visibility" <> 'PRIVATE' OR "groupId" IS NULL);
