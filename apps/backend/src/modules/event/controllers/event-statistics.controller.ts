import { EventStatisticsService } from '@/modules/event/services/event-statistics.service';
import { OptionalUser, User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { OptionalUserGuard } from '@/shared/auth/guards/optional-user.guard';
import {
  ApiEventInvite,
  EventInvite,
} from '@/shared/event-invite/event-invite.decorator';
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
import { EventStatisticsResponseDto } from './dto/event-statistics.response.dto';
import { eventsValidationPipe } from './events-validation.pipe';

// How much interest an event drew, for its main organizer with premium.
@ApiTags('events')
@Controller('events/:id')
@UsePipes(eventsValidationPipe)
export class EventStatisticsController {
  constructor(private readonly statistics: EventStatisticsService) {}

  // The page says so once it is open. Not counted by the detail itself, which
  // the client reads again and again while the page stays open.
  @Post('views')
  @UseGuards(OptionalUserGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Count one open of the detail; only the number is kept, never who. An open by an organizer or after the end is not counted',
  })
  @ApiResponse({ status: 204, description: 'Counted, or nothing to count' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not visible to the viewer',
  })
  @ApiEventInvite()
  async countView(
    @OptionalUser() user: Identity | undefined,
    @Param('id') id: string,
    @EventInvite() invite: string | undefined,
  ): Promise<void> {
    await this.statistics.countView(id, user, invite);
  }

  @Get('statistics')
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({
    summary: 'Opens and requests of an event, its main organizer only',
  })
  @ApiResponse({ status: 200, type: EventStatisticsResponseDto })
  @ApiResponse({
    status: 400,
    description: '`violations` says PREMIUM_REQUIRED without premium',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'Not the main organizer' })
  @ApiResponse({
    status: 404,
    description: 'Event not found, or not one of its organizers',
  })
  async getStatistics(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<EventStatisticsResponseDto> {
    return EventStatisticsResponseDto.fromDomain(
      await this.statistics.getStatistics(user, id),
    );
  }
}
