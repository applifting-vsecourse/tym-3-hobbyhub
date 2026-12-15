import { PrismaModule } from '@/core/prisma/prisma.module';
import { AdminAuthModule } from '@/shared/admin-auth/admin-auth.module';
import { Module } from '@nestjs/common';
import { AdminAuditLogController } from './controllers/admin-audit-log.controller';
import { AuditLogRepository } from './repositories/audit-log.repository';
import { AuditLogService } from './services/audit-log.service';

// #70, ADR-0010: the administration reads the audit log here. Each module
// writes its own entries with `recordAuditLogEntry` (`shared/audit-log`).
@Module({
  imports: [AdminAuthModule, PrismaModule],
  controllers: [AdminAuditLogController],
  providers: [AuditLogService, AuditLogRepository],
})
export class AuditLogModule {}
