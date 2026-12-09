-- ADR-0046 (#70): the administrators' second factor, BetterAuth's twoFactor
-- plugin on the admin instance. Everyone starts without it and sets it up at
-- the next sign-in.

-- AlterTable
ALTER TABLE "administrator" ADD COLUMN     "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "admin_two_factor" (
    "id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "failedVerificationCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "userId" TEXT NOT NULL,

    CONSTRAINT "admin_two_factor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_two_factor_userId_idx" ON "admin_two_factor"("userId");

-- AddForeignKey
ALTER TABLE "admin_two_factor" ADD CONSTRAINT "admin_two_factor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "administrator"("id") ON DELETE CASCADE ON UPDATE CASCADE;
