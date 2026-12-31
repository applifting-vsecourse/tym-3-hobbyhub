-- CreateEnum
CREATE TYPE "premium_intro" AS ENUM ('COMPOSITION', 'STATISTICS');

-- CreateTable
CREATE TABLE "premium_intro_seen" (
    "userId" TEXT NOT NULL,
    "intro" "premium_intro" NOT NULL,

    CONSTRAINT "premium_intro_seen_pkey" PRIMARY KEY ("userId","intro")
);

-- AddForeignKey
ALTER TABLE "premium_intro_seen" ADD CONSTRAINT "premium_intro_seen_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
