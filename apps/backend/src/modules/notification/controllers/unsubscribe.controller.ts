import { EmailSettingsService } from '@/modules/notification/services/email-settings.service';
import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UnsubscribeQuery } from './dto/unsubscribe.query';
import { UnsubscribeResponseDto } from './dto/unsubscribe.response.dto';
import { notificationsValidationPipe } from './notifications-validation.pipe';

// ADR-0061: no guard, the signed token says whose it is. Only POST: mail
// scanners open links, and a GET that unsubscribed would do it for them.
@ApiTags('notifications')
@Controller('notifications/unsubscribe')
@UsePipes(notificationsValidationPipe)
export class UnsubscribeController {
  constructor(private readonly emailSettings: EmailSettingsService) {}

  // The token is in the address, not the body: a mail client's one-click
  // unsubscribe (RFC 8058) posts a body of its own, which is ignored here.
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Switch the e-mails of a topic off by the link from one of them',
  })
  @ApiResponse({ status: 200, type: UnsubscribeResponseDto })
  @ApiResponse({ status: 400, description: 'INVALID_UNSUBSCRIBE_LINK' })
  async unsubscribe(
    @Query() { token }: UnsubscribeQuery,
  ): Promise<UnsubscribeResponseDto> {
    return { topic: await this.emailSettings.unsubscribe(token) };
  }
}
