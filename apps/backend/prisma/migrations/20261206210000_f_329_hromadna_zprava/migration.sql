-- #329, ADR-0040: hromadná zpráva organizátora schváleným účastníkům akce.
-- Každé odeslání je jeden řádek event_message (z nich se počítá limit 5 zpráv
-- na akci za 24 hodin); každý příjemce dostane notifikaci EVENT_MESSAGE se
-- stejným textem v payloadu.

-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'EVENT_MESSAGE';

-- CreateTable
CREATE TABLE "event_message" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "body" VARCHAR(1000) NOT NULL,
    "recipientCount" INTEGER NOT NULL,
    "eventId" TEXT NOT NULL,
    "senderId" TEXT,

    CONSTRAINT "event_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_message_eventId_createdAt_idx" ON "event_message"("eventId", "createdAt");

-- CreateIndex
CREATE INDEX "event_message_senderId_idx" ON "event_message"("senderId");

-- AddForeignKey
ALTER TABLE "event_message" ADD CONSTRAINT "event_message_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_message" ADD CONSTRAINT "event_message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Not expressible in Prisma (see the note at the top of schema.prisma).

-- The text is not only whitespace, as the API sees it after `trim()` (the
-- list is what `trim()` strips, see `f_06_1_zprava_bez_bilych_znaku`). The
-- column caps it at 1000 characters, the same as `EVENT_MESSAGE_MAX_LENGTH`.
ALTER TABLE "event_message" ADD CONSTRAINT "event_message_body_not_blank" CHECK (
  btrim(
    "body",
    E'\u0009\u000A\u000B\u000C\u000D                  　﻿'
  ) <> ''
);

-- A message nobody got is not sent: the service refuses it before it writes.
ALTER TABLE "event_message" ADD CONSTRAINT "event_message_recipient_count_positive" CHECK ("recipientCount" >= 1);
