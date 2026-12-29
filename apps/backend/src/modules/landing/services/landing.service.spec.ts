import {
  EventListItem,
  LandingEventSelection,
} from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { Onboarding } from '@/modules/onboarding/domain/onboarding';
import { OnboardingService } from '@/modules/onboarding/services/onboarding.service';
import { Identity } from '@/shared/auth/domain/identity';
import { mock, MockProxy } from 'jest-mock-extended';
import { LandingService } from './landing.service';

const user = { id: 'me' } as Identity;
// Thursday 19 Nov 2026, 16:00 in Prague.
const now = new Date('2026-11-19T15:00:00Z');

const anItem = (id: string): EventListItem => ({ id }) as EventListItem;

const profile = (override: Partial<Onboarding> = {}): Onboarding =>
  ({ address: null, travelRadiusKm: null, ...override }) as Onboarding;

const home = {
  street: 'Ulice 1',
  city: 'Brno',
  postalCode: '60200',
  country: 'CZ',
  latitude: 49.19,
  longitude: 16.6,
};

describe('LandingService', () => {
  let events: MockProxy<EventsService>;
  let onboarding: MockProxy<OnboardingService>;
  let service: LandingService;
  // The selections the event module was asked.
  let asked: LandingEventSelection[];

  // Answers the event rows in the order they were asked.
  const answer = (
    byRow: (selection: LandingEventSelection) => string[] | null,
  ): void => {
    events.getLandingEventIds.mockImplementation((selections) => {
      asked = selections;
      return Promise.resolve(selections.map(byRow));
    });
  };

  beforeEach(() => {
    events = mock<EventsService>();
    onboarding = mock<OnboardingService>();
    asked = [];
    answer(() => []);
    events.getLandingDays.mockImplementation((days) =>
      Promise.resolve(
        days.map((date) => ({ date, eventCount: 0, eventIds: [] })),
      ),
    );
    events.getLandingCities.mockResolvedValue([
      { city: 'Praha', eventCount: 12 },
      { city: 'Brno', eventCount: 4 },
    ]);
    events.getListItemsByIds.mockImplementation((ids) =>
      Promise.resolve(ids.map(anItem)),
    );
    events.getViewerStates.mockResolvedValue(new Map());
    onboarding.getOnboardingOf.mockResolvedValue(profile());
    service = new LandingService(events, onboarding);
  });

  it('puts the events of the week under their days, from today', async () => {
    events.getLandingDays.mockImplementation((days) =>
      Promise.resolve(
        days.map((date, index) =>
          index === 1
            ? { date, eventCount: 5, eventIds: ['a', 'b'] }
            : { date, eventCount: 0, eventIds: [] },
        ),
      ),
    );

    const { week } = await service.getLanding(undefined, {}, now);

    expect(week.status).toBe('ok');
    expect(week.days.map((day) => day.date)).toEqual([
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
    ]);
    expect(week.days[0]).toEqual({
      date: '2026-11-19',
      eventCount: 0,
      events: [],
    });
    expect(week.days[1]).toMatchObject({
      eventCount: 5,
      events: [{ id: 'a' }, { id: 'b' }],
    });
  });

  it('shows an event in every part it fits, and loads its card once', async () => {
    answer(() => ['e1']);
    events.getLandingDays.mockResolvedValue([
      { date: '2026-11-19', eventCount: 1, eventIds: ['e1'] },
    ]);

    const landing = await service.getLanding(undefined, {}, now);

    expect(events.getListItemsByIds).toHaveBeenCalledWith(['e1'], undefined);
    expect(landing.week.days[0].events).toHaveLength(1);
    expect(landing.top.events).toHaveLength(1);
    expect(landing.near?.events).toHaveLength(1);
  });

  describe('a visitor', () => {
    it('sees "near" in the busiest city until they pick one', async () => {
      const first = await service.getLanding(undefined, {}, now);
      expect(first.near?.place).toEqual({ mode: 'city', city: 'Praha' });
      expect(first.cities).toHaveLength(2);

      const picked = await service.getLanding(undefined, { city: 'Brno' }, now);
      expect(picked.near?.place).toEqual({ mode: 'city', city: 'Brno' });
      expect(asked).toContainEqual(
        expect.objectContaining({ city: 'Brno', order: 'soonest' }),
      );
    });

    it('has no state of their own on the cards', async () => {
      answer((selection) => (selection.order === 'top' ? ['t1'] : []));

      const landing = await service.getLanding(undefined, {}, now);

      expect(onboarding.getOnboardingOf).not.toHaveBeenCalled();
      expect(events.getViewerStates).not.toHaveBeenCalled();
      expect(landing.top.events[0]).toEqual({ id: 't1', viewerState: null });
    });

    it('has no "near" when no city has an event', async () => {
      events.getLandingCities.mockResolvedValue([]);

      const landing = await service.getLanding(undefined, {}, now);

      expect(landing.near).toBeNull();
      expect(asked).toHaveLength(1);
    });
  });

  describe('a signed-in person', () => {
    it('sees "near" around their home within the travel radius', async () => {
      onboarding.getOnboardingOf.mockResolvedValue(
        profile({ address: home, travelRadiusKm: 15 } as Partial<Onboarding>),
      );

      const landing = await service.getLanding(user, { city: 'Praha' }, now);

      expect(landing.near?.place).toEqual({
        mode: 'radius',
        radiusKm: 15,
        city: 'Brno',
        latitude: 49.19,
        longitude: 16.6,
      });
      expect(landing.cities).toEqual([]);
      expect(events.getLandingCities).not.toHaveBeenCalled();
      expect(asked).toContainEqual({
        order: 'nearest',
        limit: 5,
        around: { latitude: 49.19, longitude: 16.6, radiusKm: 15 },
      });
    });

    it('sees "near" in the home city without a radius', async () => {
      onboarding.getOnboardingOf.mockResolvedValue(
        profile({ address: home } as Partial<Onboarding>),
      );

      const landing = await service.getLanding(user, {}, now);

      expect(landing.near?.place).toEqual({ mode: 'city', city: 'Brno' });
      expect(landing.cities).toHaveLength(2);
    });

    it('sees their own state on the cards', async () => {
      answer((selection) => (selection.order === 'top' ? ['t1', 't2'] : []));
      events.getViewerStates.mockResolvedValue(new Map([['t1', 'JOINED']]));

      const landing = await service.getLanding(user, {}, now);

      expect(landing.top.events).toEqual([
        { id: 't1', viewerState: 'JOINED' },
        { id: 't2', viewerState: null },
      ]);
    });
  });

  describe('when a part fails, the page still answers', () => {
    it('marks only the failed row', async () => {
      answer((selection) => (selection.order === 'top' ? null : ['n1']));

      const landing = await service.getLanding(undefined, {}, now);

      expect(landing.top).toEqual({ status: 'error', events: [] });
      expect(landing.near).toMatchObject({
        status: 'ok',
        events: [{ id: 'n1' }],
      });
      expect(landing.week.status).toBe('ok');
    });

    it('marks only the week', async () => {
      events.getLandingDays.mockRejectedValue(new Error('down'));
      answer(() => ['e1']);

      const landing = await service.getLanding(undefined, {}, now);

      expect(landing.week).toEqual({ status: 'error', days: [] });
      expect(landing.top.status).toBe('ok');
    });

    it('goes without the list of cities', async () => {
      events.getLandingCities.mockRejectedValue(new Error('down'));

      const landing = await service.getLanding(
        undefined,
        { city: 'Brno' },
        now,
      );

      expect(landing.cities).toEqual([]);
      expect(landing.near?.place).toEqual({ mode: 'city', city: 'Brno' });
    });

    it('treats a person without a readable profile as one with no home', async () => {
      onboarding.getOnboardingOf.mockRejectedValue(new Error('Not found'));

      const landing = await service.getLanding(user, {}, now);

      expect(landing.near?.place).toEqual({ mode: 'city', city: 'Praha' });
    });

    it('marks every part when the cards cannot be loaded, and keeps the place', async () => {
      answer(() => ['e1']);
      events.getListItemsByIds.mockRejectedValue(new Error('down'));

      const landing = await service.getLanding(undefined, {}, now);

      expect(landing.week.status).toBe('error');
      expect(landing.top.status).toBe('error');
      expect(landing.near).toEqual({
        status: 'error',
        events: [],
        place: { mode: 'city', city: 'Praha' },
      });
    });

    it('leaves the state off the cards when it cannot be read', async () => {
      answer(() => ['e1']);
      events.getViewerStates.mockRejectedValue(new Error('down'));

      const landing = await service.getLanding(user, {}, now);

      expect(landing.top.events).toEqual([{ id: 'e1', viewerState: null }]);
    });
  });
});
