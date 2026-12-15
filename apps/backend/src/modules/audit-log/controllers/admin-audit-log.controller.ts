import { AuditLogService } from '@/modules/audit-log/services/audit-log.service';
import { adminValidationPipe } from '@/shared/admin-auth/admin-validation.pipe';
import { AdministratorGuard } from '@/shared/admin-auth/guards/administrator.guard';
import { Controller, Get, Query, UseGuards, UsePipes } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdminAuditLogListQuery } from './dto/admin-audit-log-list.query';
import { AdminAuditLogPageResponseDto } from './dto/admin-audit-log.response.dto';

// #70, ADR-0010: who did what and when in the administration.
@ApiTags('admin')
@Controller('admin/audit-log')
@ApiCookieAuth()
@UseGuards(AdministratorGuard)
@UsePipes(adminValidationPipe)
export class AdminAuditLogController {
  constructor(private readonly service: AuditLogService) {}

  @Get()
  @ApiOperation({ summary: "The administrators' interventions, newest first" })
  @ApiResponse({ status: 200, type: AdminAuditLogPageResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid filter or offset' })
  @ApiResponse({ status: 401, description: 'Not signed in as administrator' })
  async list(
    @Query() query: AdminAuditLogListQuery,
  ): Promise<AdminAuditLogPageResponseDto> {
    const page = await this.service.list({
      targetType: query.targetType,
      adminId: query.adminId,
      offset: query.offset,
    });
    return AdminAuditLogPageResponseDto.fromDomain(page);
  }
}
