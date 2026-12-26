-- AlterTable
ALTER TABLE "event_message" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "editedAt" TIMESTAMP(3),
ADD COLUMN     "isForEveryone" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "event_message_recipient" (
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "event_message_recipient_pkey" PRIMARY KEY ("messageId","userId")
);

-- CreateTable
CREATE TABLE "event_message_reaction" (
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" VARCHAR(8) NOT NULL,

    CONSTRAINT "event_message_reaction_pkey" PRIMARY KEY ("messageId","userId","emoji")
);

-- CreateTable
CREATE TABLE "event_poll_option" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "label" VARCHAR(100) NOT NULL,

    CONSTRAINT "event_poll_option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_poll_vote" (
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,

    CONSTRAINT "event_poll_vote_pkey" PRIMARY KEY ("messageId","userId")
);

-- CreateIndex
CREATE INDEX "event_message_recipient_userId_idx" ON "event_message_recipient"("userId");

-- CreateIndex
CREATE INDEX "event_message_reaction_userId_idx" ON "event_message_reaction"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "event_poll_option_messageId_position_key" ON "event_poll_option"("messageId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "event_poll_option_id_messageId_key" ON "event_poll_option"("id", "messageId");

-- CreateIndex
CREATE INDEX "event_poll_vote_userId_idx" ON "event_poll_vote"("userId");

-- CreateIndex
CREATE INDEX "event_poll_vote_optionId_idx" ON "event_poll_vote"("optionId");

-- AddForeignKey
ALTER TABLE "event_message_recipient" ADD CONSTRAINT "event_message_recipient_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "event_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_message_recipient" ADD CONSTRAINT "event_message_recipient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_message_reaction" ADD CONSTRAINT "event_message_reaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "event_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_message_reaction" ADD CONSTRAINT "event_message_reaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_poll_option" ADD CONSTRAINT "event_poll_option_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "event_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_poll_vote" ADD CONSTRAINT "event_poll_vote_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "event_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_poll_vote" ADD CONSTRAINT "event_poll_vote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_poll_vote" ADD CONSTRAINT "event_poll_vote_optionId_messageId_fkey" FOREIGN KEY ("optionId", "messageId") REFERENCES "event_poll_option"("id", "messageId") ON DELETE CASCADE ON UPDATE CASCADE;

-- ADR-0052: the fixed set of reactions, and an answer of a poll says something.
ALTER TABLE "event_message_reaction" ADD CONSTRAINT "event_message_reaction_emoji"
  CHECK ("emoji" IN ('👍', '❤️', '😂', '🎉', '😮', '😢'));
ALTER TABLE "event_poll_option" ADD CONSTRAINT "event_poll_option_label_not_blank"
  CHECK (btrim("label") <> '');
