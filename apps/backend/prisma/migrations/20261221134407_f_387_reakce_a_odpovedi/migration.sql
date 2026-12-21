-- #387, ADR-0050: odpověď na zprávu a reakce. Klíč odpovědi vede i přes
-- konverzaci, takže odpověď nemíří do cizí. Nabídku reakcí hlídá aplikace, ne
-- databáze, aby se dala změnit bez migrace.

-- AlterTable
ALTER TABLE "direct_message" ADD COLUMN     "replyToId" TEXT;

-- CreateTable
CREATE TABLE "direct_message_reaction" (
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reaction" VARCHAR(32) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "direct_message_reaction_pkey" PRIMARY KEY ("messageId","userId")
);

-- CreateIndex
CREATE INDEX "direct_message_reaction_userId_idx" ON "direct_message_reaction"("userId");

-- CreateIndex
CREATE INDEX "direct_message_conversationId_replyToId_idx" ON "direct_message"("conversationId", "replyToId");

-- CreateIndex
CREATE UNIQUE INDEX "direct_message_conversationId_id_key" ON "direct_message"("conversationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "direct_message_senderId_replyToId_key" ON "direct_message"("senderId", "replyToId");

-- AddForeignKey
ALTER TABLE "direct_message" ADD CONSTRAINT "direct_message_conversationId_replyToId_fkey" FOREIGN KEY ("conversationId", "replyToId") REFERENCES "direct_message"("conversationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_message_reaction" ADD CONSTRAINT "direct_message_reaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "direct_message"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direct_message_reaction" ADD CONSTRAINT "direct_message_reaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

