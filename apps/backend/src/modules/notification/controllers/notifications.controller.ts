import { EmailSettingsService } from '@/modules/notification/services/email-settings.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EmailSettingsDto } from './dto/email-settings.dto';
import { ListNotificationsQuery } from './dto/list-notifications.query';
import {
  NotificationCountResponseDto,
  NotificationPageResponseDto,
  NotificationResponseDto,
} from './dto/notification.response.dto';
import { ReadAllNotificationsQuery } from './dto/read-all-notifications.query';
import { notificationsValidationPipe } from './notifications-validation.pipe';

// The signed-in user's own notifications. Whose they are comes from the
// session; someone else's do not exist here (404).
@ApiTags('notifications')
@Controller('notifications')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(notificationsValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
export class NotificationsController {
  constructor(
    private readonly service: NotificationsService,
    private readonly emailSettings: EmailSettingsService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'My notifications, newest first',
    description:
      'Optionally only the read or the unread ones (`read`) and only one kind (`kind`); `total` counts what the filter lets through.',
  })
  @ApiResponse({ status: 200, type: NotificationPageResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid limit, offset, read or kind',
  })
  async list(
    @User() user: Identity,
    @Query() query: ListNotificationsQuery,
  ): Promise<NotificationPageResponseDto> {
    const page = await this.service.listMine(
      user,
      { limit: query.limit, offset: query.offset },
      { read: query.read, kind: query.kind },
    );
    return NotificationPageResponseDto.fromDomain(page);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'How many of my notifications are unread' })
  @ApiResponse({ status: 200, type: NotificationCountResponseDto })
  async unreadCount(
    @User() user: Identity,
  ): Promise<NotificationCountResponseDto> {
    return { count: await this.service.countUnread(user) };
  }

  @Get('email-settings')
  @ApiOperation({ summary: 'Which e-mails I switched off' })
  @ApiResponse({ status: 200, type: EmailSettingsDto })
  async getEmailSettings(@User() user: Identity): Promise<EmailSettingsDto> {
    return { disabledTopics: await this.emailSettings.getDisabledTopics(user) };
  }

  @Put('email-settings')
  @ApiOperation({
    summary: 'Choose which e-mails I do not want',
    description:
      'The whole choice at once. What someone would miss (a cancelled event, a payment) has no topic and always comes.',
  })
  @ApiResponse({ status: 200, type: EmailSettingsDto })
  @ApiResponse({ status: 400, description: 'Not a topic, or one twice' })
  async saveEmailSettings(
    @User() user: Identity,
    @Body() body: EmailSettingsDto,
  ): Promise<EmailSettingsDto> {
    return {
      disabledTopics: await this.emailSettings.saveDisabledTopics(
        user,
        body.disabledTopics,
      ),
    };
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark all my notifications read',
    description: 'Optionally only those of one kind (`kind`).',
  })
  @ApiResponse({
    status: 200,
    type: NotificationCountResponseDto,
    description: 'How many were unread until now',
  })
  @ApiResponse({ status: 400, description: 'Invalid kind' })
  async readAll(
    @User() user: Identity,
    @Query() query: ReadAllNotificationsQuery,
  ): Promise<NotificationCountResponseDto> {
    return { count: await this.service.markAllRead(user, query.kind) };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark one of my notifications read' })
  @ApiResponse({ status: 200, type: NotificationResponseDto })
  @ApiResponse({ status: 404, description: 'Not my notification' })
  async read(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<NotificationResponseDto> {
    const notification = await this.service.markRead(user, id);
    return NotificationResponseDto.fromDomain(notification);
  }
}
