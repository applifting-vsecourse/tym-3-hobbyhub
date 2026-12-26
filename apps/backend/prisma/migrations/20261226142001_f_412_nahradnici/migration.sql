-- ADR-0051: substitutes on a full event.
ALTER TYPE "notification_type" ADD VALUE 'SUBSTITUTE_PROMOTED';
ALTER TYPE "notification_type" ADD VALUE 'SUBSTITUTE_TOOK_SEAT';

-- On for every event, the existing ones too; the organizer may switch it off.
ALTER TABLE "event" ADD COLUMN     "allowsSubstitutes" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maxSubstitutes" INTEGER;

-- Kept in step with EVENT_MAX_SUBSTITUTES_* in the event domain.
ALTER TABLE "event" ADD CONSTRAINT "event_max_substitutes_range" CHECK (
  "maxSubstitutes" IS NULL OR "maxSubstitutes" BETWEEN 1 AND 99
);
