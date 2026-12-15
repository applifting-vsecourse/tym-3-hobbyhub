import { AdministratorRef } from '@/modules/administrator/domain/administrator';
import { AuditAction, AuditTargetType } from '@/shared/audit-log/audit-log';

// #70, ADR-0010: what administrators did, as the administration reads it.
// Written by the modules that make the change (`shared/audit-log`).

export type AuditLogEntry = {
  id: string;
  createdAt: Date;
  admin: AdministratorRef;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  description: string | null;
};

export type AuditLogQuery = {
  targetType?: AuditTargetType;
  adminId?: string;
  offset: number;
};

export const AUDIT_LOG_ADMIN_ID_MAX_LENGTH = 100;
