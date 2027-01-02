import {
  EventSuggestions,
  SUGGESTED_EVENTS_LIMIT,
  suggestedFrom,
  SuggestionSelection,
} from '@/modules/event-suggestion/domain/event-suggestion';
import { EventSuggestionRepository } from '@/modules/event-suggestion/repositories/event-suggestion.repository';
import { EventListItem } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { TRAVEL_RADIUS_DEFAULT_KM } from '@/modules/onboarding/domain/onboarding';
import { OnboardingService } from '@/modules/onboarding/services/onboarding.service';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { Injectable } from '@nestjs/common';

// Where the onboarding leads: a few events the person could join, by what they
// have just said about themselves.
@Injectable()
export class EventSuggestionsService {
  constructor(
    private readonly repository: EventSuggestionRepository,
    private readonly events: EventsService,
    private readonly onboarding: OnboardingService,
    private readonly blocks: UserBlockVisibility,
  ) {}

  // What is not filled in does not narrow: without a place the events are from
  // anywhere, without activities of any kind. When none of the person's own
  // activities has an event, others around them stand in.
  async getSuggestions(
    user: Identity,
    now: Date = new Date(),
  ): Promise<EventSuggestions> {
    const [{ interests, address, travelRadiusKm }, muted] = await Promise.all([
      this.onboarding.getOnboarding(user),
      // Not only who is hidden from the person: one they blocked themselves
      // stays in the lists, but would refuse their request.
      this.blocks.mutedFor(user.id),
    ]);
    const selection: SuggestionSelection = {
      activityIds: interests.map(({ activity }) => activity.id),
      around: address
        ? {
            latitude: address.latitude,
            longitude: address.longitude,
            radiusKm: travelRadiusKm ?? TRAVEL_RADIUS_DEFAULT_KM,
          }
        : undefined,
      startsAfter: suggestedFrom(now),
      limit: SUGGESTED_EVENTS_LIMIT,
    };
    if (selection.activityIds.length > 0) {
      const own = await this.find(user, now, selection, muted);
      if (own.length > 0) return { isOwnActivities: true, events: own };
    }
    return {
      isOwnActivities: false,
      events: await this.find(
        user,
        now,
        { ...selection, activityIds: [] },
        muted,
      ),
    };
  }

  private async find(
    user: Identity,
    now: Date,
    selection: SuggestionSelection,
    hiddenOrganizerIds: string[],
  ): Promise<EventListItem[]> {
    const found = await this.repository.getSuggestedEvents(
      now,
      selection,
      user.id,
      hiddenOrganizerIds,
    );
    const items = await this.events.getListItemsByIds(
      found.map(({ id }) => id),
      user,
    );
    // The cards come in no order of their own.
    const byId = new Map(items.map((item) => [item.id, item]));
    return found.flatMap(({ id, distanceKm }) => {
      const item = byId.get(id);
      return item ? [{ ...item, distanceKm }] : [];
    });
  }
}
