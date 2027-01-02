import { MyEventsService } from '@/modules/my-events/services/my-events.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { eventFilterOf } from '@/shared/dto/event-filter.query';
import { Controller, Get, Query, UseGuards, UsePipes } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FreeLimitsResponseDto } from './dto/free-limits.response.dto';
import { MyEventsPageQuery, MyHistoryQuery } from './dto/my-events-page.query';
import {
  PastEventsResponseDto,
  RemindersResponseDto,
  SavedEventsResponseDto,
  UpcomingEventsResponseDto,
} from './dto/my-events.response.dto';
import { myEventsValidationPipe } from './my-events-validation.pipe';

// The signed-in user's own overview, never anyone else's.
@ApiTags('my-events')
@Controller('my-events')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(myEventsValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({ status: 400, description: 'Invalid limit, offset or filter' })
export class MyEventsController {
  constructor(private readonly service: MyEventsService) {}

  @Get('upcoming')
  @ApiOperation({
    summary:
      'What is ahead of the user, soonest first: events they go to, wait for or organize, with what an organizer has to do about them',
  })
  @ApiResponse({ status: 200, type: UpcomingEventsResponseDto })
  async upcoming(
    @User() user: Identity,
    @Query() query: MyEventsPageQuery,
  ): Promise<UpcomingEventsResponseDto> {
    return UpcomingEventsResponseDto.fromDomain(
      await this.service.getUpcoming(user, query),
    );
  }

  @Get('reminders')
  @ApiOperation({
    summary:
      'What waits for the user: requests to decide, people missing on an event that starts soon, a freed seat they watch for, ratings to give',
  })
  @ApiResponse({ status: 200, type: RemindersResponseDto })
  async reminders(@User() user: Identity): Promise<RemindersResponseDto> {
    return RemindersResponseDto.fromDomain(
      await this.service.getReminders(user),
    );
  }

  @Get('history')
  @ApiOperation({
    summary:
      'Events of the user that are over or were called off, and those they were turned down on or signed off from, latest first',
  })
  @ApiResponse({ status: 200, type: PastEventsResponseDto })
  async history(
    @User() user: Identity,
    @Query() query: MyHistoryQuery,
  ): Promise<PastEventsResponseDto> {
    return PastEventsResponseDto.fromDomain(
      await this.service.getHistory(user, query, {
        ...eventFilterOf(query),
        role: query.role,
        onlyPrivate: query.onlyPrivate,
      }),
    );
  }

  @Get('free-limits')
  @ApiOperation({
    summary:
      'What the user has that counts to the limits without premium, and those limits; for everyone, a member too',
  })
  @ApiResponse({ status: 200, type: FreeLimitsResponseDto })
  async freeLimits(@User() user: Identity): Promise<FreeLimitsResponseDto> {
    return FreeLimitsResponseDto.fromDomain(
      await this.service.getFreeLimitsUse(user),
    );
  }

  @Get('saved')
  @ApiOperation({
    summary:
      'Saved events the user still decides about: on, and not signed up for. Those with a freed seat first, then the watched ones, then the soonest. Events the user may no longer see are left out, also from the total',
  })
  @ApiResponse({ status: 200, type: SavedEventsResponseDto })
  async saved(
    @User() user: Identity,
    @Query() query: MyEventsPageQuery,
  ): Promise<SavedEventsResponseDto> {
    return SavedEventsResponseDto.fromDomain(
      await this.service.getSaved(user, query),
    );
  }
}
