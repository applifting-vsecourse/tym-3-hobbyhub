import { EventSuggestions } from '@/modules/event-suggestion/domain/event-suggestion';
import { EventListItemResponseDto } from '@/shared/dto/event-list-item.response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class EventSuggestionsResponseDto {
  @ApiProperty({
    description:
      'The events are of the activities I picked; false when I picked none, or when others stand in because none of mine has a free seat',
  })
  isOwnActivities!: boolean;

  @ApiProperty({
    type: [EventListItemResponseDto],
    description: 'At most three, in the order they start',
  })
  events!: EventListItemResponseDto[];

  static fromDomain(
    suggestions: EventSuggestions,
  ): EventSuggestionsResponseDto {
    return {
      isOwnActivities: suggestions.isOwnActivities,
      events: suggestions.events.map((event) =>
        EventListItemResponseDto.fromDomain(event),
      ),
    };
  }
}
