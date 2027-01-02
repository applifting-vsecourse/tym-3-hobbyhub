import { FREE_WATCHED_EVENTS_LIMIT } from '@/modules/event-interest/domain/watch-limit';
import { EventInterestRepository } from '@/modules/event-interest/repositories/event-interest.repository';
import { EventSeatFacts } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { JoinRuleViolation } from '@/modules/participation-request/domain/participation-request';
import { ParticipationRequestsService } from '@/modules/participation-request/services/participation-requests.service';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { EventInterestsService } from './event-interests.service';

const user = { id: 'u1' } as Identity;
const now = new Date('2030-01-01T12:00:00Z');
const page = { limit: 20, offset: 0 };

// What the rules of joining say, full when they say so.
const joining = (
  violations: JoinRuleViolation[],
): { violations: JoinRuleViolation[]; isFull: boolean } => ({
  violations,
  isFull: violations.includes('EVENT_FULL'),
});

const facts = (override: Partial<EventSeatFacts> = {}): EventSeatFacts => ({
  id: 'e1',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  groupId: null,
  inviteToken: null,
  startAt: new Date('2030-01-02T10:00:00Z'),
  endAt: new Date('2030-01-02T12:00:00Z'),
  approvalMode: 'MANUAL',
  organizerIds: ['organizer'],
  freeSpots: 0,
  isHidden: false,
  allowsSubstitutes: true,
  maxSubstitutes: null,
  substituteCount: 0,
  hasSeat: false,
  isSubstitute: false,
  ...override,
});

describe('EventInterestsService', () => {
  let repository: MockProxy<EventInterestRepository>;
  let events: MockProxy<EventsService>;
  let requests: MockProxy<ParticipationRequestsService>;
  let blocks: MockProxy<UserBlockVisibility>;
  let premium: MockProxy<PremiumStatus>;
  let service: EventInterestsService;

  beforeEach(() => {
    repository = mock<EventInterestRepository>();
    repository.getRow.mockResolvedValue({ isSaved: false, isWatching: false });
    events = mock<EventsService>();
    requests = mock<ParticipationRequestsService>();
    // A full event the person could join otherwise: watching is allowed.
    requests.getJoinViolations.mockResolvedValue(joining(['EVENT_FULL']));
    blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue([]);
    premium = mock<PremiumStatus>();
    premium.isPremium.mockResolvedValue(false);
    repository.watch.mockResolvedValue(null);
    service = new EventInterestsService(
      repository,
      events,
      requests,
      blocks,
      premium,
    );
  });

  describe('save', () => {
    it('saves a full event that has not started, as the signed-in user', async () => {
      events.getVisibleEventSeatFacts.mockResolvedValue(facts());
      repository.getRow.mockResolvedValue({ isSaved: true, isWatching: false });

      await expect(service.save(user, 'e1', now)).resolves.toEqual({
        isSaved: true,
        violations: [],
        isWatching: false,
        watchViolations: [],
        headStartUntil: null,
      });
      expect(events.getVisibleEventSeatFacts).toHaveBeenCalledWith('e1', 'u1');
      expect(repository.save).toHaveBeenCalledWith('u1', 'e1');
    });

    // The same 404 as the detail: a group-only event of a group they are not
    // in, one hidden by an administrator, one of someone blocked from them.
    it('does not find an event the user may not see', async () => {
      events.getVisibleEventSeatFacts.mockResolvedValue(null);

      await expect(service.save(user, 'e1', now)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it.each<[Partial<EventSeatFacts>, string, string]>([
      [{ organizerIds: ['organizer', 'u1'] }, 'u1', 'IS_ORGANIZER'],
      [{ status: 'CANCELLED' }, 'u1', 'EVENT_CANCELLED'],
      [{ startAt: new Date('2030-01-01T11:00:00Z') }, 'u1', 'EVENT_STARTED'],
      [
        {
          status: 'FINISHED',
          startAt: new Date('2029-12-01T10:00:00Z'),
          endAt: new Date('2029-12-01T12:00:00Z'),
        },
        'u1',
        'EVENT_FINISHED',
      ],
    ])(
      'refuses %j with the code of the rule',
      async (override, userId, violation) => {
        events.getVisibleEventSeatFacts.mockResolvedValue(facts(override));

        const error = await service
          .save({ id: userId } as Identity, 'e1', now)
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(BadRequestException);
        expect((error as BadRequestException).getResponse()).toMatchObject({
          violations: [violation],
        });
        expect(repository.save).not.toHaveBeenCalled();
      },
    );
  });

  describe('remove', () => {
    // Always allowed: a saved event may be removed after it is over, and
    // asking about any other event tells nothing.
    it('removes without looking at the event', async () => {
      await service.remove(user, 'e1');

      expect(repository.remove).toHaveBeenCalledWith('u1', 'e1');
      expect(events.getVisibleEventSeatFacts).not.toHaveBeenCalled();
    });
  });

  describe('getState', () => {
    it('says whether the event is saved and why saving is refused now', async () => {
      events.getVisibleEventSeatFacts.mockResolvedValue(
        facts({
          status: 'FINISHED',
          startAt: new Date('2029-12-01T10:00:00Z'),
          endAt: new Date('2029-12-01T12:00:00Z'),
        }),
      );
      repository.getRow.mockResolvedValue({ isSaved: true, isWatching: true });
      requests.getJoinViolations.mockResolvedValue(joining(['EVENT_FINISHED']));

      await expect(service.getState(user, 'e1', now)).resolves.toEqual({
        isSaved: true,
        violations: ['EVENT_FINISHED'],
        isWatching: true,
        watchViolations: ['EVENT_FINISHED'],
        headStartUntil: null,
      });
      expect(repository.getRow).toHaveBeenCalledWith('u1', 'e1');
      expect(requests.getJoinViolations).toHaveBeenCalledWith(user, 'e1', now);
    });

    describe('the head start on a freed seat', () => {
      const until = new Date('2030-01-01T12:12:00Z');

      beforeEach(() => {
        events.getVisibleEventSeatFacts.mockResolvedValue(
          facts({ freeSpots: 1 }),
        );
        events.getHeadStartUntil.mockResolvedValue(until);
        requests.getJoinViolations.mockResolvedValue(joining([]));
      });

      it('says when the others hear to someone who heard first', async () => {
        repository.getRow.mockResolvedValue({
          isSaved: true,
          isWatching: true,
        });

        await expect(service.getState(user, 'e1', now)).resolves.toMatchObject({
          headStartUntil: until,
        });
        expect(events.getHeadStartUntil).toHaveBeenCalledWith('e1', 'u1', now);
      });

      it('says nothing to someone who does not watch the event', async () => {
        repository.getRow.mockResolvedValue({
          isSaved: true,
          isWatching: false,
        });

        await expect(service.getState(user, 'e1', now)).resolves.toMatchObject({
          headStartUntil: null,
        });
        expect(events.getHeadStartUntil).not.toHaveBeenCalled();
      });

      it('says nothing once the seat is taken again', async () => {
        repository.getRow.mockResolvedValue({
          isSaved: true,
          isWatching: true,
        });
        requests.getJoinViolations.mockResolvedValue(joining(['EVENT_FULL']));

        await expect(service.getState(user, 'e1', now)).resolves.toMatchObject({
          headStartUntil: null,
        });
      });
    });

    it('does not find an event the user may not see', async () => {
      events.getVisibleEventSeatFacts.mockResolvedValue(null);

      await expect(service.getState(user, 'e1', now)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.getRow).not.toHaveBeenCalled();
    });
  });

  // Watching a full event for a free seat.
  describe('watch', () => {
    it('watches a full event the user could otherwise join, saving it too', async () => {
      events.getVisibleEventSeatFacts.mockResolvedValue(facts());

      await expect(service.watch(user, 'e1', {}, now)).resolves.toEqual({
        isSaved: true,
        violations: [],
        isWatching: true,
        watchViolations: [],
        headStartUntil: null,
      });
      expect(repository.watch).toHaveBeenCalledWith('u1', 'e1', {
        limit: FREE_WATCHED_EVENTS_LIMIT,
        insteadOf: undefined,
        hiddenOrganizerIds: [],
        now,
      });
    });

    // ADR-0055
    it('refuses another one without premium and names the watched one', async () => {
      const watched = [
        { id: 'e2', title: 'Páteční basketbal', startAt: new Date() },
      ];
      events.getVisibleEventSeatFacts.mockResolvedValue(facts());
      repository.watch.mockResolvedValue(watched);

      const error = await service
        .watch(user, 'e1', {}, now)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        violations: ['WATCH_LIMIT_REACHED'],
        details: { limit: FREE_WATCHED_EVENTS_LIMIT, watched },
      });
    });

    it('has no limit with premium', async () => {
      premium.isPremium.mockResolvedValue(true);
      events.getVisibleEventSeatFacts.mockResolvedValue(facts());

      await service.watch(user, 'e1', {}, now);

      expect(premium.isPremium).toHaveBeenCalledWith('u1', now);
      expect(repository.watch).toHaveBeenCalledWith(
        'u1',
        'e1',
        expect.objectContaining({ limit: null }),
      );
    });

    it('passes on the event given up for this one, and who is out of sight', async () => {
      blocks.hiddenFor.mockResolvedValue(['blocked']);
      events.getVisibleEventSeatFacts.mockResolvedValue(facts());

      await service.watch(user, 'e1', { insteadOf: 'e2' }, now);

      expect(repository.watch).toHaveBeenCalledWith(
        'u1',
        'e1',
        expect.objectContaining({
          insteadOf: 'e2',
          hiddenOrganizerIds: ['blocked'],
        }),
      );
    });

    it.each<[string[], string[]]>([
      [[], ['EVENT_NOT_FULL']],
      [['HAS_SEAT', 'EVENT_FULL'], ['HAS_SEAT']],
      [['ALREADY_REQUESTED', 'EVENT_FULL'], ['ALREADY_REQUESTED']],
      [['REJECTED_BEFORE', 'EVENT_FULL'], ['REJECTED_BEFORE']],
      [['IS_ORGANIZER', 'EVENT_FULL'], ['IS_ORGANIZER']],
      [['EVENT_STARTED', 'EVENT_FULL'], ['EVENT_STARTED']],
    ])(
      'refuses when joining is refused for %j, with %j',
      async (joinViolations, violations) => {
        events.getVisibleEventSeatFacts.mockResolvedValue(facts());
        requests.getJoinViolations.mockResolvedValue(
          joining(joinViolations as JoinRuleViolation[]),
        );

        const error = await service
          .watch(user, 'e1', {}, now)
          .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(BadRequestException);
        expect((error as BadRequestException).getResponse()).toMatchObject({
          violations,
        });
        expect(repository.watch).not.toHaveBeenCalled();
      },
    );

    it('does not find an event the user may not see', async () => {
      events.getVisibleEventSeatFacts.mockResolvedValue(null);
      requests.getJoinViolations.mockResolvedValue(null);

      await expect(service.watch(user, 'e1', {}, now)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.watch).not.toHaveBeenCalled();
    });
  });

  describe('unwatch', () => {
    // Like removing: always allowed, and the event stays on the list.
    it('stops watching without looking at the event', async () => {
      await service.unwatch(user, 'e1');

      expect(repository.unwatch).toHaveBeenCalledWith('u1', 'e1');
      expect(repository.remove).not.toHaveBeenCalled();
      expect(events.getVisibleEventSeatFacts).not.toHaveBeenCalled();
    });
  });

  // ADR-0057
  describe('countWatched', () => {
    it('leaves out events of people blocked from the user', async () => {
      blocks.hiddenFor.mockResolvedValue(['blocked']);
      repository.countWatched.mockResolvedValue(2);

      await expect(service.countWatched(user, now)).resolves.toBe(2);
      expect(repository.countWatched).toHaveBeenCalledWith('u1', {
        hiddenOrganizerIds: ['blocked'],
        now,
      });
    });
  });

  describe('getWatchableEventIds', () => {
    it('keeps the events the user may start watching now', async () => {
      requests.getJoinViolations.mockImplementation((_user, eventId) =>
        Promise.resolve(
          eventId === 'full'
            ? joining(['EVENT_FULL'])
            : eventId === 'open'
              ? joining([])
              : null,
        ),
      );

      await expect(
        service.getWatchableEventIds(user, ['full', 'open'], now),
      ).resolves.toEqual(new Set(['full']));
    });
  });

  describe('getMyPage', () => {
    const row = (
      eventId: string,
      hasFreedSpot: boolean,
    ): {
      eventId: string;
      watchesFreeSpot: boolean;
      hasFreedSpot: boolean;
    } => ({
      eventId,
      watchesFreeSpot: true,
      hasFreedSpot,
    });

    it('leaves out the events of people blocked from the user', async () => {
      blocks.hiddenFor.mockResolvedValue(['blocked']);
      events.withoutRunningHeadStart.mockResolvedValue([]);
      repository.getPage.mockResolvedValue({ items: [], total: 0 });

      await service.getMyPage(user, page, now);

      expect(blocks.hiddenFor).toHaveBeenCalledWith('u1');
      expect(repository.getPage).toHaveBeenCalledWith('u1', now, page, [
        'blocked',
      ]);
    });

    // A free seat is news only to who may take it and has been told by now.
    it('names a seat freed only where the user may take it and may know', async () => {
      repository.getPage.mockResolvedValue({
        items: [
          row('mine', true),
          row('blocked', true),
          row('headStart', true),
          row('full', false),
        ],
        total: 4,
      });
      requests.getJoinViolations.mockImplementation((_user, eventId) =>
        Promise.resolve(
          joining(eventId === 'blocked' ? ['BLOCKED_ORGANIZER'] : []),
        ),
      );
      events.withoutRunningHeadStart.mockResolvedValue(['mine', 'blocked']);

      const { items, total } = await service.getMyPage(user, page, now);

      expect(items.map((item) => [item.eventId, item.hasFreedSpot])).toEqual([
        ['mine', true],
        ['blocked', false],
        ['headStart', false],
        ['full', false],
      ]);
      expect(total).toBe(4);
      expect(events.withoutRunningHeadStart).toHaveBeenCalledWith(
        ['mine', 'blocked', 'headStart'],
        'u1',
        now,
      );
      await expect(service.getFreedEventIds(user, 50, now)).resolves.toEqual([
        'mine',
      ]);
    });
  });

  // ADR-0035
  it('never saves or watches a private event, even for someone on it', async () => {
    events.getVisibleEventSeatFacts.mockResolvedValue(
      facts({ visibility: 'PRIVATE' }),
    );

    await expect(service.getState(user, 'e1', now)).resolves.toMatchObject({
      violations: ['EVENT_PRIVATE'],
      watchViolations: ['EVENT_PRIVATE'],
    });
    await expect(service.save(user, 'e1', now)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.watch(user, 'e1', {}, now)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.save).not.toHaveBeenCalled();
    expect(repository.watch).not.toHaveBeenCalled();
  });
});
