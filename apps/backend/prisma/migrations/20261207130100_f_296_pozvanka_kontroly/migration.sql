-- #296, ADR-0045: the rules of a group invitation the API keeps, as the last
-- line of defence. Its own migration: the e-mail kind added in the previous
-- one cannot be used in the transaction that adds it.

-- One waiting invitation per group and address; a new one replaces it.
CREATE UNIQUE INDEX "group_invitation_one_pending_key" ON "group_invitation"("groupId", "email") WHERE "status" = 'PENDING';

-- The address is stored in lower case, so the same address is the same invitation.
ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_email_lower_case"
  CHECK ("email" = lower("email") AND char_length("email") BETWEEN 3 AND 320);

-- A waiting invitation has no decision; every other status has its moment.
ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_decided_unless_pending"
  CHECK (("status" = 'PENDING') = ("decidedAt" IS NULL));

-- Accepted or declined by someone; whoever that was may delete their account later.
ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_decider_only_when_decided"
  CHECK ("decidedById" IS NULL OR "status" IN ('ACCEPTED', 'DECLINED'));

ALTER TABLE "group_invitation" ADD CONSTRAINT "group_invitation_expires_after_created"
  CHECK ("expiresAt" > "createdAt");

-- An e-mail still goes to a user or to an administrator, never both. Nobody's
-- only for a group invitation to an address with no account yet.
ALTER TABLE "email_delivery" DROP CONSTRAINT "email_delivery_one_recipient";
ALTER TABLE "email_delivery" ADD CONSTRAINT "email_delivery_one_recipient"
  CHECK (
    num_nonnulls("recipientId", "administratorId") = 1
    OR ("kind" = 'GROUP_INVITATION' AND num_nonnulls("recipientId", "administratorId") = 0)
  );
