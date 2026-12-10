import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  AuditLogEntry,
  AuditLogQuery,
} from '@/modules/audit-log/domain/audit-log';
import {
  ADMIN_PAGE_SIZE,
  AdminPage,
} from '@/shared/admin-auth/domain/administration';
import { AuditAction, AuditTargetType } from '@/shared/audit-log/audit-log';
import { Injectable } from '@nestjs/common';

const select = {
  id: true,
  createdAt: true,
  action: true,
  targetType: true,
  targetId: true,
  description: true,
  admin: { select: { id: true, name: true } },
} as const satisfies Prisma.AuditLogEntrySelect;

type Row = Prisma.AuditLogEntryGetPayload<{ select: typeof select }>;

// The columns hold only what `recordAuditLogEntry` wrote.
const toEntry = (row: Row): AuditLogEntry => ({
  ...row,
  action: row.action as AuditAction,
  targetType: row.targetType as AuditTargetType,
});

// #70: reads the log; writing it is `recordAuditLogEntry`, inside the
// transaction of each change.
@Injectable()
export class AuditLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: AuditLogQuery): Promise<AdminPage<AuditLogEntry>> {
    const where: Prisma.AuditLogEntryWhereInput = {
      targetType: query.targetType,
      adminId: query.adminId,
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLogEntry.findMany({
        where,
        select,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: query.offset,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.auditLogEntry.count({ where }),
    ]);
    return { items: rows.map(toEntry), total };
  }
}
