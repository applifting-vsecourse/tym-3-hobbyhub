import { NotificationSettingsService } from '@/modules/notification/services/notification-settings.service';
import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { NotificationSettingResponseDto } from './dto/notification-setting.response.dto';
import { UnsubscribeQuery } from './dto/unsubscribe.query';
import { notificationsValidationPipe } from './notifications-validation.pipe';

// ADR-0059: no guard, the signed token says whose it is. Only POST: mail
// scanners open links, and a GET that unsubscribed would do it for them.
@ApiTags('notifications')
@Controller('notifications/unsubscribe')
@UsePipes(notificationsValidationPipe)
export class UnsubscribeController {
  constructor(private readonly service: NotificationSettingsService) {}

  // The token is in the address, not the body: a mail client's one-click
  // unsubscribe (RFC 8058) posts a body of its own, which is ignored here.
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Switch a type of notification off by the link from its e-mail',
  })
  @ApiResponse({ status: 200, type: NotificationSettingResponseDto })
  @ApiResponse({ status: 400, description: 'INVALID_UNSUBSCRIBE_LINK' })
  async unsubscribe(
    @Query() { token }: UnsubscribeQuery,
  ): Promise<NotificationSettingResponseDto> {
    return NotificationSettingResponseDto.fromDomain(
      await this.service.unsubscribe(token),
    );
  }
}
