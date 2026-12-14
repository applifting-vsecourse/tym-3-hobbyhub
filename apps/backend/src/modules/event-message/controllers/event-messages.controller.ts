import { EventMessagesService } from '@/modules/event-message/services/event-messages.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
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
  EventMessagingStateResponseDto,
  SentEventMessageResponseDto,
} from './dto/event-message.response.dto';
import { SendEventMessageDto } from './dto/send-event-message.dto';
import { eventMessagesValidationPipe } from './event-messages-validation.pipe';

// #329, ADR-0040: an organizer, co-organizers included, writes to the approved
// participants. Who writes is the session; whom it may reach the server
// decides, the body only picks among them.
@ApiTags('event-message')
@Controller('events/:eventId')
@UseGuards(AuthenticatedUserGuard)
@UsePipes(eventMessagesValidationPipe)
@ApiCookieAuth()
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({
  status: 404,
  description: 'No such event, or the user does not organize it',
})
export class EventMessagesController {
  constructor(private readonly service: EventMessagesService) {}

  @Get('messaging')
  @ApiOperation({
    summary:
      'Whom the organizer may write to, whether a message can go now and how many are left',
  })
  @ApiResponse({ status: 200, type: EventMessagingStateResponseDto })
  async state(
    @User() user: Identity,
    @Param('eventId') eventId: string,
  ): Promise<EventMessagingStateResponseDto> {
    return EventMessagingStateResponseDto.fromDomain(
      await this.service.getState(user, eventId),
    );
  }

  @Post('messages')
  @ApiOperation({
    summary:
      'Send a message to every approved participant, or to the ones picked; each gets a notification and an e-mail without the text',
  })
  @ApiResponse({ status: 201, type: SentEventMessageResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'Invalid body, or no message can go now; `violations` says why and `details.nextAllowedAt` when the limit is reached',
  })
  async send(
    @User() user: Identity,
    @Param('eventId') eventId: string,
    @Body() body: SendEventMessageDto,
  ): Promise<SentEventMessageResponseDto> {
    return SentEventMessageResponseDto.fromDomain(
      await this.service.send(user, eventId, body),
    );
  }
}
