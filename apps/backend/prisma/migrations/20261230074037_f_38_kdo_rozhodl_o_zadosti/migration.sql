-- Who decided a request, so that deleting their account can erase the answer.
ALTER TABLE "participation_request" ADD COLUMN "decidedById" TEXT;
CREATE INDEX "participation_request_decidedById_idx" ON "participation_request"("decidedById");
ALTER TABLE "participation_request" ADD CONSTRAINT "participation_request_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "membership_request" ADD COLUMN "decidedById" TEXT;
CREATE INDEX "membership_request_decidedById_idx" ON "membership_request"("decidedById");
ALTER TABLE "membership_request" ADD CONSTRAINT "membership_request_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
