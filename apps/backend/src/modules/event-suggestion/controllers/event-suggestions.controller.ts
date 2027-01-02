import { EventSuggestionsService } from '@/modules/event-suggestion/services/event-suggestions.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EventSuggestionsResponseDto } from './dto/event-suggestions.response.dto';

// Always for the signed-in user, by what their own onboarding holds.
@ApiTags('event-suggestions')
@Controller('event-suggestions')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
export class EventSuggestionsController {
  constructor(private readonly suggestions: EventSuggestionsService) {}

  @Get()
  @ApiOperation({
    summary:
      'A few events with a free seat by my activities and place, for the end of the onboarding',
  })
  @ApiResponse({ status: 200, type: EventSuggestionsResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async get(@User() user: Identity): Promise<EventSuggestionsResponseDto> {
    return EventSuggestionsResponseDto.fromDomain(
      await this.suggestions.getSuggestions(user),
    );
  }
}
