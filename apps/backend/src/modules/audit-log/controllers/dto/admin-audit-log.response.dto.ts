import { AuditLogEntry } from '@/modules/audit-log/domain/audit-log';
import { AdminPage } from '@/shared/admin-auth/domain/administration';
import {
  AUDIT_ACTIONS,
  AUDIT_TARGET_TYPES,
  AuditAction,
  AuditTargetType,
} from '@/shared/audit-log/audit-log';
import { ApiProperty } from '@nestjs/swagger';

class AuditLogAdministratorResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;
}

export class AdminAuditLogEntryResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ type: AuditLogAdministratorResponseDto })
  admin!: AuditLogAdministratorResponseDto;

  @ApiProperty({ enum: AUDIT_ACTIONS })
  action!: AuditAction;

  @ApiProperty({ enum: AUDIT_TARGET_TYPES })
  targetType!: AuditTargetType;

  @ApiProperty()
  targetId!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The reason the administrator gave, or what the target was',
  })
  description!: string | null;

  static fromDomain(entry: AuditLogEntry): AdminAuditLogEntryResponseDto {
    return {
      id: entry.id,
      createdAt: entry.createdAt,
      admin: { id: entry.admin.id, name: entry.admin.name },
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      description: entry.description,
    };
  }
}

export class AdminAuditLogPageResponseDto {
  @ApiProperty({ type: [AdminAuditLogEntryResponseDto] })
  items!: AdminAuditLogEntryResponseDto[];

  @ApiProperty()
  total!: number;

  static fromDomain(
    page: AdminPage<AuditLogEntry>,
  ): AdminAuditLogPageResponseDto {
    return {
      items: page.items.map((entry) =>
        AdminAuditLogEntryResponseDto.fromDomain(entry),
      ),
      total: page.total,
    };
  }
}
