import { EventSuggestionRepository } from '@/modules/event-suggestion/repositories/event-suggestion.repository';
import { EventListItem } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { Onboarding } from '@/modules/onboarding/domain/onboarding';
import { OnboardingService } from '@/modules/onboarding/services/onboarding.service';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { mock, MockProxy } from 'jest-mock-extended';
import { EventSuggestionsService } from './event-suggestions.service';

const user = { id: 'me' } as Identity;
const now = new Date('2027-01-02T10:00:00Z');

const home = {
  street: null,
  district: 'Praha 7',
  city: 'Praha',
  postalCode: null,
  country: 'Česko',
  latitude: 50.1,
  longitude: 14.43,
};
const interests = ['football', 'yoga'].map((id) => ({
  activity: { id },
  level: null,
})) as Onboarding['interests'];

describe('EventSuggestionsService', () => {
  let repository: MockProxy<EventSuggestionRepository>;
  let events: MockProxy<EventsService>;
  let onboarding: MockProxy<OnboardingService>;
  let blocks: MockProxy<UserBlockVisibility>;
  let service: EventSuggestionsService;

  const answered = (answers: Partial<Onboarding>): void => {
    onboarding.getOnboarding.mockResolvedValue({
      interests: [],
      address: null,
      travelRadiusKm: null,
      ...answers,
    } as Onboarding);
  };

  beforeEach(() => {
    repository = mock<EventSuggestionRepository>();
    events = mock<EventsService>();
    onboarding = mock<OnboardingService>();
    blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue(['blocked']);
    // The cards come in another order than they were asked for.
    events.getListItemsByIds.mockImplementation((ids) =>
      Promise.resolve(
        [...ids]
          .reverse()
          .map((id) => ({ id, distanceKm: null }) as EventListItem),
      ),
    );
    service = new EventSuggestionsService(
      repository,
      events,
      onboarding,
      blocks,
    );
  });

  it("looks for the person's own activities within their travel radius", async () => {
    answered({ interests, address: home, travelRadiusKm: 40 });
    repository.getSuggestedEvents.mockResolvedValue([
      { id: 'e1', distanceKm: 2 },
      { id: 'e2', distanceKm: 4.5 },
    ]);

    await expect(service.getSuggestions(user, now)).resolves.toEqual({
      isOwnActivities: true,
      events: [
        { id: 'e1', distanceKm: 2 },
        { id: 'e2', distanceKm: 4.5 },
      ],
    });
    expect(repository.getSuggestedEvents).toHaveBeenCalledTimes(1);
    expect(repository.getSuggestedEvents).toHaveBeenCalledWith(
      now,
      {
        activityIds: ['football', 'yoga'],
        around: { latitude: 50.1, longitude: 14.43, radiusKm: 40 },
        // Time to get there.
        startsAfter: new Date('2027-01-02T11:30:00Z'),
        limit: 3,
      },
      'me',
      ['blocked'],
    );
  });

  it('offers other events around when none of the own activities has one', async () => {
    answered({ interests, address: home, travelRadiusKm: 25 });
    repository.getSuggestedEvents
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'quiz', distanceKm: 6 }]);

    await expect(service.getSuggestions(user, now)).resolves.toEqual({
      isOwnActivities: false,
      events: [{ id: 'quiz', distanceKm: 6 }],
    });
    expect(repository.getSuggestedEvents).toHaveBeenLastCalledWith(
      now,
      expect.objectContaining({
        activityIds: [],
        around: { latitude: 50.1, longitude: 14.43, radiusKm: 25 },
      }),
      'me',
      ['blocked'],
    );
  });

  it('looks everywhere without a place, and for anything without activities', async () => {
    answered({});
    repository.getSuggestedEvents.mockResolvedValue([]);

    await expect(service.getSuggestions(user, now)).resolves.toEqual({
      isOwnActivities: false,
      events: [],
    });
    expect(repository.getSuggestedEvents).toHaveBeenCalledTimes(1);
    expect(repository.getSuggestedEvents).toHaveBeenCalledWith(
      now,
      expect.objectContaining({ activityIds: [], around: undefined }),
      'me',
      ['blocked'],
    );
  });
});
