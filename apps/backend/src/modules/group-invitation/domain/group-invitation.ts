import { createHash, randomBytes } from 'node:crypto';
import { GroupRole } from '@/modules/group/domain/group';

// #296, ADR-0045: an admin of a group invites one person by e-mail. The link
// works once, for 7 days, and only for the account with that address if one
// exists when the invitation is accepted.

export const GROUP_INVITATION_VALID_DAYS = 7;
// How many invitations one group may send in any 24 hours.
export const GROUP_INVITATION_DAILY_LIMIT = 50;
// The same limit as the column `group_invitation.email`.
export const GROUP_INVITATION_EMAIL_MAX_LENGTH = 320;

const DAY_MS = 24 * 60 * 60 * 1000;

// The same values as the `group_invitation_status` enum. Expiry is not a
// status: a PENDING invitation past `expiresAt` is expired.
export type GroupInvitationStatus =
  'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED';

export type GroupInvitation = {
  id: string;
  groupId: string;
  email: string;
  status: GroupInvitationStatus;
  createdAt: Date;
  expiresAt: Date;
};

/** One address is one invitation, however it was typed. */
export const normalizeInvitationEmail = (email: string): string =>
  email.trim().toLowerCase();

export const invitationExpiryOf = (sentAt: Date): Date =>
  new Date(sentAt.getTime() + GROUP_INVITATION_VALID_DAYS * DAY_MS);

/** Where the daily limit starts counting. */
export const dailyLimitWindowStart = (now: Date): Date =>
  new Date(now.getTime() - DAY_MS);

/** 192 random bits, safe in an address. Only the e-mail ever carries it. */
export const newInvitationToken = (): string =>
  randomBytes(24).toString('base64url');

/** What the database keeps of the token: enough to compare, not to send. */
export const hashInvitationToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

// Why an admin cannot invite this person now. BLOCKED says nothing of who
// blocked whom.
export type InvitationViolation =
  'GROUP_CANCELLED' | 'IS_MEMBER' | 'BLOCKED' | 'DAILY_LIMIT';

export const invitationViolations = (input: {
  groupStatus: 'ACTIVE' | 'CANCELLED';
  // The invitee's role in the group; null when they have no account or are
  // not in it.
  inviteeRole: GroupRole | null;
  // A block between the admin and the invitee, either way.
  isBlocked: boolean;
  sentInLast24h: number;
}): InvitationViolation[] => {
  const violations: InvitationViolation[] = [];
  if (input.groupStatus === 'CANCELLED') violations.push('GROUP_CANCELLED');
  if (input.inviteeRole !== null) violations.push('IS_MEMBER');
  if (input.isBlocked) violations.push('BLOCKED');
  if (!isUnderDailyLimit(input.sentInLast24h)) violations.push('DAILY_LIMIT');
  return violations;
};

// The violations an admin learns of. An address typed by hand must not tell
// whether it has an account (ADR-0045): IS_MEMBER and BLOCKED exist only for
// accounts, so for such an address the invitation silently goes nowhere. A
// person picked in the search is known to the admin already.
const ACCOUNT_ONLY_VIOLATIONS: readonly InvitationViolation[] = [
  'IS_MEMBER',
  'BLOCKED',
];

export const shownInvitationViolations = (
  violations: readonly InvitationViolation[],
  isTypedAddress: boolean,
): InvitationViolation[] =>
  isTypedAddress
    ? violations.filter((v) => !ACCOUNT_ONLY_VIOLATIONS.includes(v))
    : [...violations];

// What the signed-in person's invitation to a group means for them.
// NONE: nothing to show (no invitation, or they are a member already).
// VALID: they may accept or decline it. INVALID: used, replaced or expired.
// NOT_FOR_YOU: sent to another address than the person's own.
// EMAIL_NOT_VERIFIED: theirs, but they verify their e-mail first.
export const INVITATION_STATES = [
  'NONE',
  'VALID',
  'INVALID',
  'NOT_FOR_YOU',
  'EMAIL_NOT_VERIFIED',
] as const;
export type InvitationState = (typeof INVITATION_STATES)[number];

export const invitationStateOf = (input: {
  invitation: Pick<GroupInvitation, 'status' | 'expiresAt' | 'email'> | null;
  viewer: { email: string; emailVerified: boolean };
  viewerRole: GroupRole | null;
  // A block between the viewer and someone who runs the group, either way:
  // what stops the invitation from being sent stops it from being used.
  isBlockedWithAdmin: boolean;
  now: Date;
}): InvitationState => {
  const { invitation, viewer, viewerRole, isBlockedWithAdmin, now } = input;
  if (!invitation) return 'NONE';
  if (
    invitation.status !== 'PENDING' ||
    invitation.expiresAt.getTime() <= now.getTime()
  ) {
    return 'INVALID';
  }
  // ADR-0045: only the account with the invited address, so a forwarded
  // link lets nobody else in, account or not.
  if (normalizeInvitationEmail(viewer.email) !== invitation.email) {
    return 'NOT_FOR_YOU';
  }
  if (viewerRole !== null) return 'NONE';
  // Says nothing of the block: the invitation just no longer holds.
  if (isBlockedWithAdmin) return 'INVALID';
  if (!viewer.emailVerified) return 'EMAIL_NOT_VERIFIED';
  return 'VALID';
};

/** Under the group's limit of invitations in the last 24 hours. */
export const isUnderDailyLimit = (sentInLast24h: number): boolean =>
  sentInLast24h < GROUP_INVITATION_DAILY_LIMIT;
