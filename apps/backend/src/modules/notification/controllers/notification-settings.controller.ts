import { NotificationSettingsService } from '@/modules/notification/services/notification-settings.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  ChangeNotificationSettingDto,
  NotificationSettingParam,
} from './dto/change-notification-setting.dto';
import { NotificationSettingResponseDto } from './dto/notification-setting.response.dto';
import { notificationsValidationPipe } from './notifications-validation.pipe';

// The signed-in user's own switches (ADR-0059).
@ApiTags('notifications')
@Controller('notifications/settings')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(notificationsValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
export class NotificationSettingsController {
  constructor(private readonly service: NotificationSettingsService) {}

  @Get()
  @ApiOperation({
    summary: 'The types of notifications I can switch off, and which are on',
  })
  @ApiResponse({ status: 200, type: [NotificationSettingResponseDto] })
  async list(
    @User() user: Identity,
  ): Promise<NotificationSettingResponseDto[]> {
    const settings = await this.service.listMine(user);
    return settings.map((setting) =>
      NotificationSettingResponseDto.fromDomain(setting),
    );
  }

  @Put(':type')
  @ApiOperation({ summary: 'Switch one type of my notifications on or off' })
  @ApiResponse({ status: 200, type: NotificationSettingResponseDto })
  @ApiResponse({
    status: 400,
    description: 'A type that cannot be switched off, or an invalid body',
  })
  async change(
    @User() user: Identity,
    @Param() { type }: NotificationSettingParam,
    @Body() { isEnabled }: ChangeNotificationSettingDto,
  ): Promise<NotificationSettingResponseDto> {
    return NotificationSettingResponseDto.fromDomain(
      await this.service.change(user, { type, isEnabled }),
    );
  }
}
