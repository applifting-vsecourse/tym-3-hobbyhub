-- #387, ADR-0049: soukromé zprávy mezi přáteli. Jedna konverzace na dvojici,
-- seřazená jako přátelství; přežije konec přátelství a vidí ji jen přátelé
-- (hlídá služba). Smazání uživatele smaže jeho konverzace i se zprávami druhé
-- strany.

-- CreateTable
CREATE TABLE "conversation" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastMessageAt" TIMESTAMP(3) NOT NULL,
    "userALastReadAt" TIMESTAMP(3),
    "userBLastReadAt" TIMESTAMP(3),
    "userAId" TEXT NOT NULL,
    "userBId" TEXT NOT NULL,

    CONSTRAINT "conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direct_message" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "body" VARCHAR(1000) NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,

    CONSTRAINT "direct_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "conversation_userBId_idx" ON "conversation"("userBId");

-- CreateIndex
CREATE UNIQUE INDEX "conversation_userAId_userBId_key" ON "conversation"("userAId", "userBId");

-- CreateIndex
CREATE INDEX "direct_message_conversationId_createdAt_id_idx" ON "direct_message"("conversationId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "direct_message_senderId_createdAt_idx" ON "direct_message"("senderId", "createdAt");

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_userAId_fkey" FOREIGN KEY ("userAId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_userBId_fkey" FOREIGN KEY ("userBId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_message" ADD CONSTRAINT "direct_message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_message" ADD CONSTRAINT "direct_message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Not expressible in Prisma (see the note at the top of schema.prisma).

-- Together with the unique (userAId, userBId): at most one conversation per
-- pair and never one with oneself. COLLATE "C" compares bytes, as
-- `friendPairOf` does in the app, whatever the database collation.
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_ordered_pair"
  CHECK ("userAId" COLLATE "C" < "userBId" COLLATE "C");

-- The text is not only whitespace, as the API sees it after `trim()` (the
-- same list as `event_message_body_not_blank`). The column caps it at 1000
-- characters, the same as `DIRECT_MESSAGE_MAX_LENGTH`.
ALTER TABLE "direct_message" ADD CONSTRAINT "direct_message_body_not_blank" CHECK (
  btrim(
    "body",
    E'\u0009\u000A\u000B\u000C\u000D                  　﻿'
  ) <> ''
);
