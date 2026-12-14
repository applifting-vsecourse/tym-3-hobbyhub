-- CreateTable
CREATE TABLE "premium_teaser_dismissal" (
    "userId" TEXT NOT NULL,
    "dismissedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "premium_teaser_dismissal_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "premium_teaser_dismissal" ADD CONSTRAINT "premium_teaser_dismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

