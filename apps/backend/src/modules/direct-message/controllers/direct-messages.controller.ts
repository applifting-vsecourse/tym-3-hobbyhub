import { DirectMessageEvent } from '@/modules/direct-message/domain/direct-message';
import { DirectMessageEvents } from '@/modules/direct-message/services/direct-message-events';
import { DirectMessagesService } from '@/modules/direct-message/services/direct-messages.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Param,
  Post,
  Put,
  Query,
  Sse,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { interval, map, merge, Observable } from 'rxjs';
import { directMessagesValidationPipe } from './direct-messages-validation.pipe';
import {
  ConversationPageResponseDto,
  DirectMessagePageResponseDto,
  DirectMessageResponseDto,
  UnreadDirectMessagesResponseDto,
} from './dto/direct-message.response.dto';
import { ListConversationsQuery } from './dto/list-conversations.query';
import { ListDirectMessagesQuery } from './dto/list-direct-messages.query';
import { ReactToMessageDto } from './dto/react-to-message.dto';
import { SendDirectMessageDto } from './dto/send-direct-message.dto';

/** Often enough that no proxy closes a quiet stream. */
const PING_MS = 25_000;

const NOT_FRIENDS = {
  status: 404,
  description:
    'Not friends (now), oneself, or no such person: the same answer as for a conversation that does not exist',
};

const NO_SUCH_MESSAGE = {
  status: 404,
  description: `${NOT_FRIENDS.description}; or a message of another conversation`,
};

const toMessageEvent = (event: DirectMessageEvent): MessageEvent => ({
  type: event.type,
  data:
    event.type === 'read'
      ? { friendId: event.friendId }
      : {
          friendId: event.friendId,
          message: DirectMessageResponseDto.fromDomain(event.message),
        },
});

// ADR-0049: private messages between friends. The reader and the sender
// are the session; the friend is the path, so nobody can even name a
// conversation of others.
@ApiTags('direct-message')
@Controller('conversations')
@UseGuards(AuthenticatedUserGuard)
@UsePipes(directMessagesValidationPipe)
@ApiCookieAuth()
@ApiResponse({ status: 401, description: 'Not signed in' })
export class DirectMessagesController {
  constructor(
    private readonly service: DirectMessagesService,
    private readonly events: DirectMessageEvents,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'The conversations with friends, the latest message first, with what is unread',
  })
  @ApiResponse({ status: 200, type: ConversationPageResponseDto })
  async list(
    @User() user: Identity,
    @Query() query: ListConversationsQuery,
  ): Promise<ConversationPageResponseDto> {
    return ConversationPageResponseDto.fromDomain(
      await this.service.listConversations(user, query.offset),
    );
  }

  @Get('unread-count')
  @ApiOperation({
    summary: "How many friends' messages the user has not read",
  })
  @ApiResponse({ status: 200, type: UnreadDirectMessagesResponseDto })
  async unreadCount(
    @User() user: Identity,
  ): Promise<UnreadDirectMessagesResponseDto> {
    return { count: await this.service.countUnread(user) };
  }

  @Sse('events')
  @ApiOperation({
    summary:
      'Server-sent events: `message` when a message to or from the user is written, `message-changed` when a reaction to one changed, `read` when the user read a conversation in another window, `ping` to keep the stream open',
  })
  @ApiProduces('text/event-stream')
  @ApiResponse({ status: 200, description: 'The stream of events' })
  stream(@User() user: Identity): Observable<MessageEvent> {
    return this.events.untilStopped(
      merge(
        this.events.for(user.id).pipe(map(toMessageEvent)),
        interval(PING_MS).pipe(
          map((): MessageEvent => ({ type: 'ping', data: '' })),
        ),
      ),
    );
  }

  @Get(':friendId/messages')
  @ApiOperation({
    summary:
      'The friend and a page of the conversation, newest first; empty before the first message',
  })
  @ApiResponse({ status: 200, type: DirectMessagePageResponseDto })
  @ApiResponse(NOT_FRIENDS)
  async messages(
    @User() user: Identity,
    @Param('friendId') friendId: string,
    @Query() query: ListDirectMessagesQuery,
  ): Promise<DirectMessagePageResponseDto> {
    return DirectMessagePageResponseDto.fromDomain(
      await this.service.listMessages(user, friendId, query.before),
    );
  }

  @Post(':friendId/messages')
  @ApiOperation({
    summary:
      'Write to a friend; the friend sees it at once, with no notification or e-mail',
  })
  @ApiResponse({ status: 201, type: DirectMessageResponseDto })
  @ApiResponse({ status: 400, description: 'Empty, blank or too long' })
  @ApiResponse({
    status: 404,
    description: `${NOT_FRIENDS.description}; \`REPLY_TARGET_NOT_FOUND\`: the message to answer is not in this conversation`,
  })
  @ApiResponse({
    status: 409,
    description: '`ALREADY_REPLIED`: the user answered that message before',
  })
  @ApiResponse({
    status: 429,
    description:
      '`MESSAGE_LIMIT_REACHED`: too many messages in the last minute; `details.nextAllowedAt` says when the next may go',
  })
  async send(
    @User() user: Identity,
    @Param('friendId') friendId: string,
    @Body() body: SendDirectMessageDto,
  ): Promise<DirectMessageResponseDto> {
    return DirectMessageResponseDto.fromDomain(
      await this.service.send(user, friendId, body),
    );
  }

  @Put(':friendId/messages/:messageId/reaction')
  @ApiOperation({
    summary:
      "The user's one reaction to a message, their own or the friend's; another one replaces it",
  })
  @ApiResponse({ status: 200, type: DirectMessageResponseDto })
  @ApiResponse({ status: 400, description: 'Not a reaction on offer' })
  @ApiResponse(NO_SUCH_MESSAGE)
  async react(
    @User() user: Identity,
    @Param('friendId') friendId: string,
    @Param('messageId') messageId: string,
    @Body() body: ReactToMessageDto,
  ): Promise<DirectMessageResponseDto> {
    return DirectMessageResponseDto.fromDomain(
      await this.service.react(user, friendId, messageId, body.reaction),
    );
  }

  @Delete(':friendId/messages/:messageId/reaction')
  @ApiOperation({
    summary: "Takes the user's reaction away; nothing happens without one",
  })
  @ApiResponse({ status: 200, type: DirectMessageResponseDto })
  @ApiResponse(NO_SUCH_MESSAGE)
  async unreact(
    @User() user: Identity,
    @Param('friendId') friendId: string,
    @Param('messageId') messageId: string,
  ): Promise<DirectMessageResponseDto> {
    return DirectMessageResponseDto.fromDomain(
      await this.service.react(user, friendId, messageId, null),
    );
  }

  @Post(':friendId/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "The friend's messages are read" })
  @ApiResponse({ status: 204 })
  @ApiResponse(NOT_FRIENDS)
  async read(
    @User() user: Identity,
    @Param('friendId') friendId: string,
  ): Promise<void> {
    await this.service.markRead(user, friendId);
  }
}
