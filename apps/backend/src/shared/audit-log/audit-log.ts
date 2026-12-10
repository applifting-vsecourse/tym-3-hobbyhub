import { Prisma } from '@/generated/prisma/client';

// ADR-0010, ADR-0022: what an administrator did, kept as evidence. Written in
// the same transaction as the change itself, so no change goes unrecorded:
// every module whose repository makes an administrator's change calls
// `recordAuditLogEntry` with its transaction. The administration reads it in
// the `audit-log` module (#70).

export const AUDIT_ACTIONS = [
  'EVENT_HIDDEN',
  'EVENT_RESTORED',
  'USERS_BLOCKED',
  'USERS_UNBLOCKED',
  // ADR-0023: the queue of reports; taking a report over and handing it to a
  // colleague are both REPORT_ASSIGNED.
  'REPORT_ASSIGNED',
  'REPORT_RESOLVED',
  'REPORT_REOPENED',
  // #70, ADR-0024: administrators managing each other. The log keeps who
  // deactivated whom after a reactivation clears `deactivatedBy`.
  'ADMINISTRATOR_INVITED',
  'ADMINISTRATOR_INVITATION_RESENT',
  'ADMINISTRATOR_DEACTIVATED',
  'ADMINISTRATOR_REACTIVATED',
  // ADR-0046: a colleague reset someone's lost second factor.
  'ADMINISTRATOR_MFA_RESET',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_TARGET_TYPES = [
  'EVENT',
  'USER',
  'REPORT',
  'ADMINISTRATOR',
] as const;
export type AuditTargetType = (typeof AUDIT_TARGET_TYPES)[number];

export type AuditLogEntryInput = {
  adminId: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  // The reason the administrator gave, or what the target was.
  description?: string;
};

export const recordAuditLogEntry = async (
  tx: Prisma.TransactionClient,
  entry: AuditLogEntryInput,
): Promise<void> => {
  await tx.auditLogEntry.create({
    data: {
      adminId: entry.adminId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      description: entry.description ?? null,
    },
  });
};
