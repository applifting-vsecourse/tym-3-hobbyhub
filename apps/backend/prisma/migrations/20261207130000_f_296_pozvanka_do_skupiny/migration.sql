-- CreateEnum
CREATE TYPE "group_invitation_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'REVOKED');

-- AlterEnum
ALTER TYPE "EmailKind" ADD VALUE 'GROUP_INVITATION';

-- CreateTable
CREATE TABLE "group_invitation" (
    "id" TEXT NOT NULL,
    "status" "group_invitation_status" NOT NULL DEFAULT 'PENDING',
    "email" VARCHAR(320) NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "decidedAt" TIMESTAMP(3),
    "groupId" TEXT NOT NULL,
    "invitedById" TEXT,
    "decidedById" TEXT,

    CONSTRAINT "group_invitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "group_invitation_tokenHash_key" ON "group_invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "group_invitation_groupId_createdAt_idx" ON "group_invitation"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "group_invitation_email_idx" ON "group_invitation"("email");

-- AddForeignKey
ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
