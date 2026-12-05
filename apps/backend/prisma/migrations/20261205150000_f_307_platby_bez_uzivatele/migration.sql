-- #307, ADR-0036: the records of payments are kept when their owner deletes
-- the account (an accounting document), with no user.
ALTER TABLE "payment" DROP CONSTRAINT "payment_userId_fkey";

ALTER TABLE "payment" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "payment" ADD CONSTRAINT "payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
