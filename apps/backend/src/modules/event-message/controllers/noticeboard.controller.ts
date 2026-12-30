import { NoticeboardService } from '@/modules/event-message/services/noticeboard.service';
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
  Param,
  Patch,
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
import {
  BoardReactionDto,
  BoardVoteDto,
  EditBoardMessageDto,
  ListBoardQuery,
} from './dto/noticeboard.dto';
import { BoardPageResponseDto } from './dto/noticeboard.response.dto';
import { eventMessagesValidationPipe } from './event-messages-validation.pipe';

// ADR-0052: the noticeboard. Sending stays `POST events/:eventId/messages`.
@ApiTags('noticeboard')
@Controller('events/:eventId/board')
@UseGuards(AuthenticatedUserGuard)
@UsePipes(eventMessagesValidationPipe)
@ApiCookieAuth()
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({
  status: 404,
  description: 'No such event or message for this user',
})
export class NoticeboardController {
  constructor(private readonly service: NoticeboardService) {}

  @Get()
  @ApiOperation({ summary: 'Messages of the noticeboard, newest first' })
  @ApiResponse({ status: 200, type: BoardPageResponseDto })
  async list(
    @User() user: Identity,
    @Param('eventId') eventId: string,
    @Query() query: ListBoardQuery,
  ): Promise<BoardPageResponseDto> {
    return BoardPageResponseDto.fromDomain(
      await this.service.getPage(user, eventId, {
        limit: query.limit,
        offset: query.offset,
      }),
    );
  }

  @Patch(':messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change the words of an own message' })
  async edit(
    @User() user: Identity,
    @Param('eventId') eventId: string,
    @Param('messageId') messageId: string,
    @Body() body: EditBoardMessageDto,
  ): Promise<void> {
    await this.service.edit(user, eventId, messageId, body.message);
  }

  @Delete(':messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take a message off the board (organizers)' })
  async delete(
    @User() user: Identity,
    @Param('eventId') eventId: string,
    @Param('messageId') messageId: string,
  ): Promise<void> {
    await this.service.delete(user, eventId, messageId);
  }

  @Put(':messageId/reaction')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Give or take back an emoji' })
  async react(
    @User() user: Identity,
    @Param('eventId') eventId: string,
    @Param('messageId') messageId: string,
    @Body() body: BoardReactionDto,
  ): Promise<void> {
    await this.service.react(user, eventId, messageId, {
      emoji: body.emoji,
      isOn: body.isOn,
    });
  }

  @Put(':messageId/vote')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Vote in the poll of a message, or change the vote',
  })
  async vote(
    @User() user: Identity,
    @Param('eventId') eventId: string,
    @Param('messageId') messageId: string,
    @Body() body: BoardVoteDto,
  ): Promise<void> {
    await this.service.vote(user, eventId, messageId, body.optionId);
  }
}
