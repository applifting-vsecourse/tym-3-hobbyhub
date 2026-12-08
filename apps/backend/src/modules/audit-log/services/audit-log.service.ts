import {
  AuditLogEntry,
  AuditLogQuery,
} from '@/modules/audit-log/domain/audit-log';
import { AuditLogRepository } from '@/modules/audit-log/repositories/audit-log.repository';
import { AdminPage } from '@/shared/admin-auth/domain/administration';
import { Injectable } from '@nestjs/common';

// #70: every administrator reads the whole log; there is one role (ADR-0010).
@Injectable()
export class AuditLogService {
  constructor(private readonly repository: AuditLogRepository) {}

  list(query: AuditLogQuery): Promise<AdminPage<AuditLogEntry>> {
    return this.repository.list(query);
  }
}
