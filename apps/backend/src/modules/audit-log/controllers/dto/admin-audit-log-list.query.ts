import { AUDIT_LOG_ADMIN_ID_MAX_LENGTH } from '@/modules/audit-log/domain/audit-log';
import {
  AUDIT_TARGET_TYPES,
  AuditTargetType,
} from '@/shared/audit-log/audit-log';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class AdminAuditLogListQuery {
  @ApiPropertyOptional({ enum: AUDIT_TARGET_TYPES })
  @IsOptional()
  @IsIn(AUDIT_TARGET_TYPES)
  targetType?: AuditTargetType;

  @ApiPropertyOptional({
    maxLength: AUDIT_LOG_ADMIN_ID_MAX_LENGTH,
    description: 'Only what this administrator did',
  })
  @IsOptional()
  @IsString()
  @MaxLength(AUDIT_LOG_ADMIN_ID_MAX_LENGTH)
  adminId?: string;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}
