import { EventInterestsService } from '@/modules/event-interest/services/event-interests.service';
import { EventListItem } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { MyHistoryFilter } from '@/modules/my-events/domain/my-events';
import { MyEventsRepository } from '@/modules/my-events/repositories/my-events.repository';
import { EventApplicationFacts } from '@/modules/participation-request/domain/participation-request';
import { ParticipationRequestsService } from '@/modules/participation-request/services/participation-requests.service';
import { RatingsService } from '@/modules/rating/services/ratings.service';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { MyEventsService } from './my-events.service';

const user = { id: 'u1' } as Identity;
const now = new Date('2030-01-01T12:00:00Z');
const page = { limit: 20, offset: 0 };
const filter: MyHistoryFilter = { activityIds: [] };

const aCard = (
  id: string,
  override: Partial<EventListItem> = {},
): EventListItem =>
  ({
    id,
    startAt: new Date('2030-01-02T10:00:00Z'),
    endAt: new Date('2030-01-02T12:00:00Z'),
    isHidden: false,
    takenCount: 4,
    minParticipants: 2,
    maxParticipants: 4,
    ...override,
  }) as EventListItem;

const facts = (
  eventId: string,
  override: Partial<EventApplicationFacts> = {},
): EventApplicationFacts => ({
  eventId,
  eventStatus: 'PUBLISHED',
  seat: null,
  requests: ['PENDING'],
  ...override,
});

const host = (
  eventId: string,
): { eventId: string; isHost: boolean; isCancelled: boolean } => ({
  eventId,
  isHost: true,
  isCancelled: false,
});
const guest = (
  eventId: string,
): { eventId: string; isHost: boolean; isCancelled: boolean } => ({
  ...host(eventId),
  isHost: false,
});

describe('MyEventsService', () => {
  let repository: MockProxy<MyEventsRepository>;
  let events: MockProxy<EventsService>;
  let requests: MockProxy<ParticipationRequestsService>;
  let ratings: MockProxy<RatingsService>;
  let interests: MockProxy<EventInterestsService>;
  let blocks: MockProxy<UserBlockVisibility>;
  let service: MyEventsService;

  beforeEach(() => {
    repository = mock<MyEventsRepository>();
    events = mock<EventsService>();
    requests = mock<ParticipationRequestsService>();
    requests.getMyApplicationFactsOf.mockResolvedValue([]);
    requests.countPendingRequests.mockResolvedValue(new Map());
    ratings = mock<RatingsService>();
    ratings.getEventsToRateOrganizer.mockResolvedValue([]);
    ratings.getParticipantsToRate.mockResolvedValue(new Map());
    interests = mock<EventInterestsService>();
    interests.getWatchableEventIds.mockResolvedValue(new Set());
    blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue(['blocked']);
    service = new MyEventsService(
      repository,
      events,
      requests,
      ratings,
      interests,
      blocks,
    );
  });

  describe('getUpcoming', () => {
    it('says where the person stands on each event, in the order of the page', async () => {
      repository.getPage.mockResolvedValue({
        items: [guest('going'), host('mine'), guest('waiting'), guest('next')],
        total: 45,
      });
      // The cards come in no particular order.
      events.getListItemsByIds.mockResolvedValue(
        ['next', 'waiting', 'mine', 'going'].map((id) => aCard(id)),
      );
      requests.getMyApplicationFactsOf.mockResolvedValue([
        facts('going', { seat: 'APPROVED', requests: ['APPROVED'] }),
        // A seat on an own event changes nothing: they run it.
        facts('mine', { seat: 'APPROVED', requests: [] }),
        facts('waiting'),
        facts('next', { seat: 'WAITLISTED', requests: ['APPROVED'] }),
      ]);

      const result = await service.getUpcoming(user, page, now);

      expect(
        result.items.map(({ event, status }) => [event.id, status]),
      ).toEqual([
        ['going', 'APPROVED'],
        ['mine', 'HOST'],
        ['waiting', 'PENDING'],
        ['next', 'SUBSTITUTE'],
      ]);
      expect(result).toMatchObject({ total: 45, nextOffset: 4 });
      expect(repository.getPage).toHaveBeenCalledWith(
        'u1',
        'ahead',
        now,
        page,
        {
          hiddenOrganizerIds: ['blocked'],
        },
      );
    });

    it('tells the host, and nobody else, what the event needs', async () => {
      const short = { takenCount: 1 };
      repository.getPage.mockResolvedValue({
        items: [host('mine'), guest('theirs'), host('started'), host('hidden')],
        total: 4,
      });
      events.getListItemsByIds.mockResolvedValue([
        aCard('mine', short),
        aCard('theirs', short),
        aCard('started', { ...short, startAt: now }),
        aCard('hidden', { ...short, isHidden: true }),
      ]);
      requests.getMyApplicationFactsOf.mockResolvedValue([
        facts('theirs', { seat: 'APPROVED' }),
      ]);
      requests.countPendingRequests.mockResolvedValue(new Map([['mine', 3]]));

      const { items } = await service.getUpcoming(user, page, now);

      expect(
        items.map(({ event, pendingRequestCount, needsPeople }) => [
          event.id,
          pendingRequestCount,
          needsPeople,
        ]),
      ).toEqual([
        ['mine', 3, true],
        ['theirs', 0, false],
        ['started', 0, false],
        ['hidden', 0, false],
      ]);
      // Nothing can be decided on the others any more.
      expect(requests.countPendingRequests).toHaveBeenCalledWith(user, [
        'mine',
      ]);
    });

    it('counts the next offset from the rows passed, not the rows shown', async () => {
      repository.getPage.mockResolvedValue({
        items: [guest('gone'), guest('left'), host('last')],
        total: 23,
      });
      events.getListItemsByIds.mockResolvedValue([
        aCard('left'),
        aCard('last'),
      ]);
      requests.getMyApplicationFactsOf.mockResolvedValue([
        facts('left', { seat: 'CANCELLED', requests: ['APPROVED'] }),
      ]);

      const result = await service.getUpcoming(
        user,
        { limit: 3, offset: 20 },
        now,
      );

      expect(result.items.map(({ event }) => event.id)).toEqual(['last']);
      expect(result.nextOffset).toBeNull();
    });
  });

  describe('getHistory', () => {
    // Their own outcome stays, so only this tells them the event was not on.
    it('says how each event ended, also that it was called off', async () => {
      const cancelled = { eventStatus: 'CANCELLED' } as const;
      repository.getPage.mockResolvedValue({
        items: [
          guest('been'),
          host('hosted'),
          { ...guest('left'), isCancelled: true },
          { ...guest('stayed'), isCancelled: true },
          { ...host('mineOff'), isCancelled: true },
        ],
        total: 5,
      });
      events.getListItemsByIds.mockResolvedValue(
        ['been', 'hosted', 'left', 'stayed', 'mineOff'].map((id) => aCard(id)),
      );
      requests.getMyApplicationFactsOf.mockResolvedValue([
        facts('been', { seat: 'APPROVED' }),
        facts('hosted', { requests: [] }),
        facts('left', { ...cancelled, seat: 'CANCELLED', requests: [] }),
        facts('stayed', { ...cancelled, seat: 'APPROVED' }),
        facts('mineOff', { ...cancelled, requests: [] }),
      ]);

      const result = await service.getHistory(user, page, filter, now);

      expect(
        result.items.map(({ event, isHost, status, isEventCancelled }) => [
          event.id,
          isHost,
          status,
          isEventCancelled,
        ]),
      ).toEqual([
        ['been', false, 'APPROVED', false],
        ['hosted', true, null, false],
        ['left', false, 'WITHDRAWN', true],
        ['stayed', false, 'EVENT_CANCELLED', true],
        ['mineOff', true, null, true],
      ]);
    });

    // The rating rules, not this overview, decide whom they may rate.
    it('marks what the person may still rate', async () => {
      repository.getPage.mockResolvedValue({
        items: [guest('been'), host('hosted')],
        total: 2,
      });
      events.getListItemsByIds.mockResolvedValue([
        aCard('been'),
        aCard('hosted'),
      ]);
      requests.getMyApplicationFactsOf.mockResolvedValue([
        facts('been', { seat: 'APPROVED' }),
      ]);
      ratings.getEventsToRateOrganizer.mockResolvedValue(['been']);
      ratings.getParticipantsToRate.mockResolvedValue(new Map([['hosted', 4]]));

      const { items } = await service.getHistory(user, page, filter, now);

      expect(
        items.map(({ canRateOrganizer, participantsToRate }) => [
          canRateOrganizer,
          participantsToRate,
        ]),
      ).toEqual([
        [true, 0],
        [false, 4],
      ]);
    });

    it('passes the filter on as it came', async () => {
      const narrowed: MyHistoryFilter = {
        activityIds: ['a1'],
        search: 'florbal',
        role: 'HOST',
        onlyPrivate: true,
      };
      repository.getPage.mockResolvedValue({ items: [], total: 0 });
      events.getListItemsByIds.mockResolvedValue([]);

      await service.getHistory(user, page, narrowed, now);

      expect(repository.getPage).toHaveBeenCalledWith('u1', 'past', now, page, {
        filter: narrowed,
        hiddenOrganizerIds: ['blocked'],
      });
    });

    // The same rule between fields as the public list.
    it('refuses a date range that ends before it starts', async () => {
      await expect(
        service.getHistory(
          user,
          page,
          { ...filter, dateFrom: '2030-02-01', dateTo: '2030-01-01' },
          now,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.getPage).not.toHaveBeenCalled();
    });
  });

  describe('getReminders', () => {
    it('lists everything that waits for the person, kind by kind', async () => {
      repository.getHostedNotStarted.mockResolvedValue(['short', 'asked']);
      interests.getFreedEventIds.mockResolvedValue(['freed']);
      repository.getEndedSince.mockResolvedValue(['been', 'hosted', 'rated']);
      events.getListItemsByIds.mockResolvedValue([
        aCard('short', {
          takenCount: 3,
          minParticipants: 5,
          organizerId: 'u1',
          visibility: 'PUBLIC',
        }),
        aCard('asked'),
        aCard('freed'),
        aCard('been'),
        aCard('hosted'),
        aCard('rated'),
      ]);
      requests.countPendingRequests.mockResolvedValue(new Map([['asked', 3]]));
      ratings.getEventsToRateOrganizer.mockResolvedValue(['been']);
      ratings.getParticipantsToRate.mockResolvedValue(new Map([['hosted', 4]]));

      const reminders = await service.getReminders(user, now);

      expect(
        reminders.map(({ kind, count, event }) => [kind, count, event.id]),
      ).toEqual([
        ['JOIN_REQUESTS', 3, 'asked'],
        ['MISSING_PEOPLE', 2, 'short'],
        ['FREED_SEAT', 1, 'freed'],
        ['RATE_ORGANIZER', 1, 'been'],
        ['RATE_PARTICIPANTS', 4, 'hosted'],
      ]);
      // Only where people are missing, and only to the main organizer.
      expect(
        reminders.filter((item) => item.canBoost).map(({ event }) => event.id),
      ).toEqual(['short']);
      // A week is how long ratings may be given.
      expect(repository.getEndedSince).toHaveBeenCalledWith(
        'u1',
        new Date('2029-12-25T12:00:00Z'),
        now,
      );
    });

    it('is empty when nothing waits', async () => {
      repository.getHostedNotStarted.mockResolvedValue(['fine']);
      interests.getFreedEventIds.mockResolvedValue([]);
      repository.getEndedSince.mockResolvedValue([]);
      events.getListItemsByIds.mockResolvedValue([aCard('fine')]);

      await expect(service.getReminders(user, now)).resolves.toEqual([]);
    });
  });

  describe('getSaved', () => {
    const saved = (
      eventId: string,
      watchesFreeSpot = false,
      hasFreedSpot = false,
    ): {
      eventId: string;
      watchesFreeSpot: boolean;
      hasFreedSpot: boolean;
    } => ({ eventId, watchesFreeSpot, hasFreedSpot });

    // Only a full event that has not started is even asked about.
    it('tells which events are watched, freed, and which may be watched', async () => {
      interests.getMyPage.mockResolvedValue({
        items: [
          saved('freed', true, true),
          saved('watched', true),
          saved('full'),
          saved('started'),
          saved('open'),
        ],
        total: 30,
      });
      events.getListItemsByIds.mockResolvedValue([
        aCard('open', { takenCount: 2 }),
        aCard('started', { startAt: now }),
        aCard('full'),
        aCard('watched'),
        aCard('freed', { takenCount: 3 }),
      ]);
      interests.getWatchableEventIds.mockResolvedValue(new Set(['full']));

      const result = await service.getSaved(user, page, now);

      expect(
        result.items.map((item) => [
          item.id,
          item.watchesFreeSpot,
          item.hasFreedSpot,
          item.canWatchFreeSpot,
        ]),
      ).toEqual([
        ['freed', true, true, false],
        ['watched', true, false, false],
        ['full', false, false, true],
        ['started', false, false, false],
        ['open', false, false, false],
      ]);
      expect(result).toMatchObject({ total: 30, nextOffset: 5 });
      expect(interests.getWatchableEventIds).toHaveBeenCalledWith(
        user,
        ['full', 'watched'],
        now,
      );
    });

    it('drops an event that disappeared between the two queries', async () => {
      interests.getMyPage.mockResolvedValue({
        items: [saved('gone')],
        total: 1,
      });
      events.getListItemsByIds.mockResolvedValue([]);

      await expect(service.getSaved(user, page, now)).resolves.toEqual({
        items: [],
        total: 1,
        nextOffset: null,
      });
    });
  });

  // ADR-0057: asked for by members too, so it counts what the limits do.
  describe('getFreeLimitsUse', () => {
    it('puts what the user has beside the limits without premium', async () => {
      events.countEventsOn.mockResolvedValue(5);
      interests.countWatched.mockResolvedValue(2);

      await expect(service.getFreeLimitsUse(user, now)).resolves.toEqual({
        events: { count: 5, freeLimit: 3 },
        watching: { count: 2, freeLimit: 1 },
      });
      expect(events.countEventsOn).toHaveBeenCalledWith(user, now);
      expect(interests.countWatched).toHaveBeenCalledWith(user, now);
    });
  });
});
