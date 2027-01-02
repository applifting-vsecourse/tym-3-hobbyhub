import { ActivitiesService } from '@/modules/activity/services/activities.service';
import { CancellationReasonsService } from '@/modules/cancellation-reason/services/cancellation-reasons.service';
import {
  CreateEventData,
  Event,
  EventDetail,
  EventFacts,
  EventListItem,
  EventSeatFacts,
  GROUP_EVENTS_PAGE_SIZE,
  LandingEventSelection,
  UpdateEventData,
} from '@/modules/event/domain/event';
import { FREE_EVENTS_LIMIT } from '@/modules/event/domain/event-limit';
import { EventAdministrationRepository } from '@/modules/event/repositories/event-administration.repository';
import { EventDetailRepository } from '@/modules/event/repositories/event-detail.repository';
import { EventLandingRepository } from '@/modules/event/repositories/event-landing.repository';
import { EventListRepository } from '@/modules/event/repositories/event-list.repository';
import { EventRepository } from '@/modules/event/repositories/event.repository';
import { FreeSpotNoticeRepository } from '@/modules/event/repositories/free-spot-notice.repository';
import { GroupsService } from '@/modules/group/services/groups.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { EventsService } from './events.service';

// Nobody is blocked here; blocks have tests of their own.
const noBlocks = (): MockProxy<UserBlockVisibility> => {
  const blocks = mock<UserBlockVisibility>();
  blocks.hiddenFor.mockResolvedValue([]);
  blocks.hiddenFrom.mockResolvedValue([]);
  return blocks;
};

// One clock read for every fixture: two `anEvent()` calls must describe the
// same event, not two a millisecond apart.
const NOW = Date.now();
const inAnHour = (): Date => new Date(NOW + 3600 * 1000);

const anEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 'e1',
  title: 'Čtvrteční florbal',
  description: 'Rekreační hra pro mírně pokročilé.',
  equipment: null,
  imageUrl: null,
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  venueType: 'PLACE',
  isAddressPublic: false,
  approvalMode: 'MANUAL',
  allowsSubstitutes: true,
  maxSubstitutes: null,
  startAt: inAnHour(),
  endAt: new Date(inAnHour().getTime() + 3600 * 1000),
  publishedAt: new Date(NOW),
  createdAt: new Date(NOW),
  minParticipants: 8,
  maxParticipants: 12,
  contributionAmount: 80,
  contributionNote: null,
  contact: null,
  externalChatUrl: null,
  accessNote: null,
  isHidden: false,
  hiddenReason: null,
  location: {
    street: 'Chabařovická 4',
    city: 'Praha 8',
    postalCode: '18200',
    country: 'Česko',
    placeName: 'ZŠ Kobylisy',
    latitude: 50.1297,
    longitude: 14.4421,
  },
  activity: {
    id: 'a1',
    name: 'Florbal',
    icon: 'florbal',
    defaultMinParticipants: 8,
    defaultMaxParticipants: 12,
  },
  organizerId: 'u1',
  cancellationReason: null,
  cancellationNote: null,
  externalOccupiedSpots: 4,
  externalGroups: [],
  approvedCount: 0,
  occupiedSpots: 4,
  missingToMinimum: 4,
  freeSpots: 8,
  fillState: 'BELOW_MINIMUM',
  ...overrides,
});

// A new event and an edit of one: the edit also says the kind of venue.
const input = (): CreateEventData & UpdateEventData => ({
  visibility: 'PUBLIC',
  title: 'Čtvrteční florbal',
  activityId: 'a1',
  description: 'Rekreační hra pro mírně pokročilé.',
  venueType: 'PLACE',
  isAddressPublic: false,
  approvalMode: 'AUTOMATIC',
  allowsSubstitutes: true,
  maxSubstitutes: null,
  startAt: inAnHour(),
  endAt: new Date(inAnHour().getTime() + 3600 * 1000),
  location: {
    street: 'Chabařovická 4',
    city: 'Praha 8',
    postalCode: '18200',
    country: 'Česko',
  },
  minParticipants: 8,
  maxParticipants: 12,
  externalOccupiedSpots: 4,
});

describe('EventsService', () => {
  const setup = (
    isActivityAvailable = true,
    isReasonAvailable = true,
  ): {
    repository: MockProxy<EventRepository>;
    details: MockProxy<EventDetailRepository>;
    lists: MockProxy<EventListRepository>;
    landing: MockProxy<EventLandingRepository>;
    administration: MockProxy<EventAdministrationRepository>;
    notifications: MockProxy<NotificationsService>;
    groups: MockProxy<GroupsService>;
    premium: MockProxy<PremiumStatus>;
    freeSpotNotices: MockProxy<FreeSpotNoticeRepository>;
    service: EventsService;
  } => {
    const repository = mock<EventRepository>();
    const details = mock<EventDetailRepository>();
    const lists = mock<EventListRepository>();
    const landing = mock<EventLandingRepository>();
    const administration = mock<EventAdministrationRepository>();
    // No substitutes waiting: a freed seat stays free.
    repository.promoteSubstitutes.mockResolvedValue({
      promotedIds: [],
      freeSpots: 1,
    });
    repository.getEventAudience.mockResolvedValue({
      participantIds: [],
      applicantIds: [],
      waitlistedIds: [],
    });
    const activities = mock<ActivitiesService>();
    activities.isAvailable.mockResolvedValue(isActivityAvailable);
    const reasons = mock<CancellationReasonsService>();
    reasons.isAvailable.mockResolvedValue(isReasonAvailable);
    const notifications = mock<NotificationsService>();
    const groups = mock<GroupsService>();
    groups.getMemberRole.mockResolvedValue(null);
    const premium = mock<PremiumStatus>();
    premium.premiumAmong.mockResolvedValue(new Set());
    const freeSpotNotices = mock<FreeSpotNoticeRepository>();
    return {
      repository,
      details,
      lists,
      landing,
      administration,
      notifications,
      groups,
      premium,
      freeSpotNotices,
      service: new EventsService(
        repository,
        administration,
        landing,
        lists,
        details,
        activities,
        reasons,
        notifications,
        groups,
        noBlocks(),
        premium,
        freeSpotNotices,
      ),
    };
  };

  // An event organized by `u1` (the main organizer, as in `anEvent`) and the
  // co-organizer `co`.
  const organized = (
    ...args: Parameters<typeof setup>
  ): ReturnType<typeof setup> => {
    const context = setup(...args);
    context.repository.getEventFacts.mockResolvedValue({
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      inviteToken: null,
      startAt: inAnHour(),
      endAt: new Date(inAnHour().getTime() + 3600 * 1000),
      approvalMode: 'MANUAL',
      organizerIds: ['u1', 'co'],
      freeSpots: 8,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    });
    return context;
  };

  it('refuses to publish for an unverified e-mail and saves nothing', async () => {
    const { repository, service } = setup();

    const error = await service
      .createEvent({ id: 'u1', emailVerified: false } as Identity, input())
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      (error as BadRequestException).getResponse() as { violations: unknown },
    ).toMatchObject({ violations: ['EMAIL_NOT_VERIFIED'] });
    expect(repository.createPublishedEvent).not.toHaveBeenCalled();
  });

  // The photo is decoded on the server, nonsense behind the prefix is out.
  it('refuses an event photo that is not an image and saves nothing', async () => {
    const { repository, service } = setup();

    await expect(
      service.createEvent({ id: 'u1', emailVerified: true } as Identity, {
        ...input(),
        imageUrl: 'data:image/webp;base64,AAAA',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createPublishedEvent).not.toHaveBeenCalled();
  });

  it('publishes the event with the signed-in user as organizer', async () => {
    const { repository, service } = setup();
    const created = anEvent();
    repository.createPublishedEvent.mockResolvedValue(created);
    const data = input();

    await expect(
      service.createEvent({ id: 'u1', emailVerified: true } as Identity, data),
    ).resolves.toEqual(created);
    expect(repository.createPublishedEvent).toHaveBeenCalledWith(
      {
        ...data,
        organizerId: 'u1',
        inviteToken: null,
        publishedAt: expect.any(Date),
      },
      FREE_EVENTS_LIMIT,
    );
  });

  // ADR-0055
  describe('the limit of events without premium', () => {
    const user = { id: 'u1', emailVerified: true } as Identity;

    it('refuses one more, saying how many there may be and which they are', async () => {
      const { repository, service } = setup();
      const events = [{ id: 'e2', title: 'Tenis', startAt: new Date() }];
      repository.createPublishedEvent.mockResolvedValue(null);
      repository.listEventsOn.mockResolvedValue(events);

      const error = await service
        .createEvent(user, input())
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        code: 'EVENT_LIMIT_REACHED',
        violations: ['EVENT_LIMIT_REACHED'],
        details: { limit: FREE_EVENTS_LIMIT, events },
      });
    });

    it('is not there with premium', async () => {
      const { repository, premium, service } = setup();
      premium.isPremium.mockResolvedValue(true);
      repository.createPublishedEvent.mockResolvedValue(anEvent());

      await service.createEvent(user, input());

      expect(repository.createPublishedEvent).toHaveBeenCalledWith(
        expect.anything(),
        null,
      );
    });
  });

  it.each([
    ['a start in the past', { startAt: new Date(Date.now() - 1000) }],
    ['an end before the start', { endAt: new Date(Date.now() + 1000) }],
    ['a minimum above the maximum', { minParticipants: 13 }],
    ['more occupied seats than the maximum', { externalOccupiedSpots: 13 }],
    [
      'groups outside the app holding more people than their seats',
      {
        externalGroups: [
          { gender: 'MALE' as const, age: 25, count: 3 },
          { gender: 'FEMALE' as const, age: 30, count: 3 },
        ],
      },
    ],
    [
      'a latitude without a longitude',
      { location: { ...input().location, latitude: 50.1 } },
    ],
    [
      'a longitude without a latitude',
      { location: { ...input().location, longitude: 14.4 } },
    ],
  ])('refuses %s', async (_, override) => {
    const { repository, service } = setup();

    await expect(
      service.createEvent({ id: 'u1', emailVerified: true } as Identity, {
        ...input(),
        ...override,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createPublishedEvent).not.toHaveBeenCalled();
  });

  it('refuses an activity that does not exist or is retired', async () => {
    const { repository, service } = setup(false);

    await expect(
      service.createEvent(
        { id: 'u1', emailVerified: true } as Identity,
        input(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createPublishedEvent).not.toHaveBeenCalled();
  });

  it('passes the page and the activity filter to the list', async () => {
    const { lists, service } = setup();
    const now = new Date();
    lists.getUpcomingPublicEvents.mockResolvedValue({
      items: [],
      total: 0,
    });

    await service.getUpcomingPublicEvents(
      { limit: 20, offset: 0 },
      { activityIds: ['a1'] },
      now,
    );

    expect(lists.getUpcomingPublicEvents).toHaveBeenCalledWith(
      now,
      { limit: 20, offset: 0 },
      { activityIds: ['a1'], hiddenOrganizerIds: [] },
    );
  });

  // ADR-0041: who has premium is for the signed-in only (visibility matrix).
  describe('the premium badge of the organizer on event cards', () => {
    const cards = [
      { id: 'e1', organizerId: 'gold' },
      { id: 'e2', organizerId: 'plain' },
      { id: 'e3', organizerId: 'gold' },
    ] as EventListItem[];
    const asked = {
      list: (
        service: EventsService,
        viewer?: Identity,
      ): Promise<EventListItem[]> =>
        service
          .getUpcomingPublicEvents(
            { limit: 20, offset: 0 },
            { activityIds: [] },
            new Date(),
            viewer,
          )
          .then((page) => page.items),
      picked: (
        service: EventsService,
        viewer?: Identity,
      ): Promise<EventListItem[]> =>
        service.getListItemsByIds(['e1', 'e2', 'e3'], viewer),
    };
    const withCards = (): ReturnType<typeof setup> => {
      const context = setup();
      context.lists.getUpcomingPublicEvents.mockResolvedValue({
        items: cards,
        total: 3,
      });
      context.lists.getListItemsByIds.mockResolvedValue(cards);
      context.premium.premiumAmong.mockResolvedValue(new Set(['gold']));
      return context;
    };

    it.each(['list', 'picked'] as const)(
      'is on the %s cards for a signed-in viewer, in one query',
      async (kind) => {
        const { premium, service } = withCards();
        const items = await asked[kind](service, { id: 'me' } as Identity);

        expect(items.map((item) => item.isOrganizerPremium)).toEqual([
          true,
          false,
          true,
        ]);
        expect(premium.premiumAmong).toHaveBeenCalledTimes(1);
        expect(premium.premiumAmong).toHaveBeenCalledWith(
          ['gold', 'plain'],
          expect.any(Date),
        );
      },
    );

    it.each(['list', 'picked'] as const)(
      'is not on the %s cards for a visitor, not even as "no"',
      async (kind) => {
        const { premium, service } = withCards();
        const items = await asked[kind](service);

        for (const item of items) {
          expect(item).not.toHaveProperty('isOrganizerPremium');
        }
        expect(premium.premiumAmong).not.toHaveBeenCalled();
      },
    );
  });

  describe('similar events', () => {
    it('is a 404 when the viewer may not open the detail', async () => {
      const { details, lists, service } = setup();
      details.getShowableEventById.mockResolvedValue(null);

      await expect(service.getSimilarEvents('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(lists.getSimilarEvents).not.toHaveBeenCalled();
    });

    it('asks the repository for events like the one in the detail', async () => {
      const { repository, details, lists, service } = setup();
      const now = new Date();
      details.getShowableEventById.mockResolvedValue({
        visibility: 'PUBLIC',
      } as EventDetail);
      repository.getEventFacts.mockResolvedValue({
        organizerIds: ['o1'],
      } as EventFacts);
      lists.getSimilarEvents.mockResolvedValue([]);

      await service.getSimilarEvents('e1', { id: 'u1' } as Identity, now);

      expect(lists.getSimilarEvents).toHaveBeenCalledWith('e1', now, []);
    });
  });

  it('refuses a date range that ends before it starts', async () => {
    const { lists, service } = setup();

    await expect(
      service.getUpcomingPublicEvents(
        { limit: 20, offset: 0 },
        { activityIds: [], dateFrom: '2026-11-16', dateTo: '2026-11-15' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(lists.getUpcomingPublicEvents).not.toHaveBeenCalled();
  });

  it.each([
    { priceFrom: 300, priceTo: 100 },
    { durationHoursFrom: 3, durationHoursTo: 1 },
    { capacityFrom: 12, capacityTo: 4 },
  ])('refuses a number range that ends before it starts: %j', async (range) => {
    const { lists, service } = setup();

    await expect(
      service.getUpcomingPublicEvents(
        { limit: 20, offset: 0 },
        { activityIds: [], ...range },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(lists.getUpcomingPublicEvents).not.toHaveBeenCalled();
  });

  it('reports a missing event as not found', async () => {
    const { repository, service } = setup();
    repository.getEventById.mockResolvedValue(null);

    await expect(service.getEvent('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reports an event that does not exist, or cannot be shown, as not found', async () => {
    const { details, service } = setup();
    details.getShowableEventById.mockResolvedValue(null);

    await expect(service.getEventDetail('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  describe('a private event (ADR-0035)', () => {
    const detail = { visibility: 'PRIVATE' } as EventDetail;
    const facts: EventFacts = {
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PRIVATE',
      groupId: null,
      inviteToken: 'secret',
      startAt: inAnHour(),
      endAt: new Date(inAnHour().getTime() + 3600 * 1000),
      approvalMode: 'AUTOMATIC',
      organizerIds: ['organizer', 'co-organizer'],
      freeSpots: 3,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    };
    const organizer = { id: 'organizer', emailVerified: true } as Identity;
    const stranger = { id: 'stranger' } as Identity;
    const violationsOf = async (
      promise: Promise<unknown>,
    ): Promise<unknown> => {
      const error = await promise.catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(BadRequestException);
      return (
        (error as BadRequestException).getResponse() as { violations: unknown }
      ).violations;
    };
    const withEvent = (
      overrides: Partial<EventFacts> = {},
    ): ReturnType<typeof setup> => {
      const context = setup();
      const current = { ...facts, ...overrides };
      context.details.getShowableEventById.mockResolvedValue(detail);
      context.repository.getEventFacts.mockResolvedValue(current);
      context.details.getShowableEventSeatFacts.mockResolvedValue({
        ...current,
        hasSeat: false,
        isSubstitute: false,
      });
      context.repository.isInvolvedIn.mockResolvedValue(false);
      context.repository.setInviteToken.mockResolvedValue(true);
      return context;
    };

    it('is created with premium, with an unguessable invite link', async () => {
      const { repository, premium, service } = setup();
      premium.isPremium.mockResolvedValue(true);
      repository.createPublishedEvent.mockResolvedValue(anEvent());

      await service.createEvent(organizer, {
        ...input(),
        visibility: 'PRIVATE',
      });

      const created = repository.createPublishedEvent.mock.calls[0]![0];
      expect(created.visibility).toBe('PRIVATE');
      expect(created.inviteToken).toMatch(/^[\w-]{32}$/);
    });

    it('is refused without premium and nothing is saved', async () => {
      const { repository, premium, service } = setup();
      premium.isPremium.mockResolvedValue(false);

      expect(
        await violationsOf(
          service.createEvent(organizer, { ...input(), visibility: 'PRIVATE' }),
        ),
      ).toEqual(['PREMIUM_REQUIRED']);
      expect(repository.createPublishedEvent).not.toHaveBeenCalled();
    });

    it('never needs premium, nor makes a link, for a public event', async () => {
      const { repository, premium, service } = setup();
      premium.isPremium.mockResolvedValue(false);
      repository.createPublishedEvent.mockResolvedValue(anEvent());

      await service.createEvent(organizer, input());

      expect(repository.createPublishedEvent).toHaveBeenCalledWith(
        expect.objectContaining({ visibility: 'PUBLIC', inviteToken: null }),
        FREE_EVENTS_LIMIT,
      );
    });

    it.each([
      ['a visitor', undefined],
      ['a signed-in stranger', stranger],
    ])('opens to %s with the invite link only', async (_name, viewer) => {
      const { service } = withEvent();

      await expect(
        service.getEventDetail('e1', viewer, 'secret'),
      ).resolves.toMatchObject(detail);
      for (const invite of [undefined, 'old']) {
        await expect(
          service.getEventDetail('e1', viewer, invite),
        ).rejects.toBeInstanceOf(NotFoundException);
      }
    });

    it('opens to its organizers and the people on it without the link', async () => {
      const { repository, service } = withEvent({ inviteToken: null });
      await expect(
        service.getEventDetail('e1', organizer),
      ).resolves.toMatchObject(detail);
      repository.isInvolvedIn.mockResolvedValue(true);
      await expect(
        service.getEventDetail('e1', stranger),
      ).resolves.toMatchObject(detail);
    });

    it('stops opening with the link once it is over', async () => {
      const { service } = withEvent();

      await expect(
        service.getEventDetail('e1', stranger, 'secret', facts.endAt),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lets the holder of the link join, report and see similar ones', async () => {
      const { service } = withEvent();

      await expect(
        service.getVisibleEventSeatFacts('e1', 'stranger', 'secret'),
      ).resolves.toMatchObject({ id: 'e1' });
      await expect(
        service.getVisibleEventSeatFacts('e1', 'stranger'),
      ).resolves.toBeNull();
      await expect(
        service.getVisibleEventOrganizerIds('e1', stranger, 'secret'),
      ).resolves.toEqual(facts.organizerIds);
      await expect(
        service.getVisibleEventOrganizerIds('e1', stranger),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.getSimilarEvents('e1', stranger),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('does not open to someone blocked from an organizer, link or not', async () => {
      const { repository } = withEvent();
      const blocks = mock<UserBlockVisibility>();
      blocks.hiddenFor.mockResolvedValue(['co-organizer']);
      const service = new EventsService(
        repository,
        mock<EventAdministrationRepository>(),
        mock<EventLandingRepository>(),
        mock<EventListRepository>(),
        mock<EventDetailRepository>(),
        mock<ActivitiesService>(),
        mock<CancellationReasonsService>(),
        mock<NotificationsService>(),
        mock<GroupsService>(),
        blocks,
        mock<PremiumStatus>(),
        mock<FreeSpotNoticeRepository>(),
      );

      await expect(
        service.getEventDetail('e1', stranger, 'secret'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.getVisibleEventSeatFacts('e1', 'stranger', 'secret'),
      ).resolves.toBeNull();
    });

    it.each(['organizer', 'co-organizer'])(
      'lets its %s read, renew and turn off the link, without premium',
      async (id) => {
        const { repository, premium, service } = withEvent();
        const user = { id } as Identity;

        await expect(service.getInviteToken(user, 'e1')).resolves.toBe(
          'secret',
        );
        const renewed = await service.renewInviteToken(user, 'e1');
        expect(renewed).not.toBe('secret');
        expect(repository.setInviteToken).toHaveBeenCalledWith(
          'e1',
          renewed,
          expect.any(Date),
        );
        await service.disableInviteToken(user, 'e1');
        expect(repository.setInviteToken).toHaveBeenLastCalledWith(
          'e1',
          null,
          expect.any(Date),
        );
        expect(premium.isPremium).not.toHaveBeenCalled();
      },
    );

    it('hides the link from everyone else, even with a seat', async () => {
      const { repository, service } = withEvent();
      repository.isInvolvedIn.mockResolvedValue(true);

      for (const attempt of [
        service.getInviteToken(stranger, 'e1'),
        service.renewInviteToken(stranger, 'e1'),
        service.disableInviteToken(stranger, 'e1'),
      ]) {
        await expect(attempt).rejects.toBeInstanceOf(NotFoundException);
      }
      expect(repository.setInviteToken).not.toHaveBeenCalled();
    });

    it('refuses a link on a public event and on one that ended meanwhile', async () => {
      const publicEvent = withEvent({ visibility: 'PUBLIC' });
      expect(
        await violationsOf(
          publicEvent.service.renewInviteToken(organizer, 'e1'),
        ),
      ).toEqual(['EVENT_NOT_PRIVATE']);

      const ended = withEvent();
      ended.repository.setInviteToken.mockResolvedValue(false);
      expect(
        await violationsOf(ended.service.renewInviteToken(organizer, 'e1')),
      ).toEqual(['EVENT_OVER']);
    });
  });

  // ADR-0055
  describe('the composition of the participants on the detail', () => {
    const stats = {
      menCount: 4,
      womenCount: 3,
      medianAge: 33,
    } as unknown as EventDetail['stats'];
    const viewer = { id: 'viewer' } as Identity;
    const opened = (
      isPremium: boolean,
      detailStats: EventDetail['stats'] = stats,
    ): ReturnType<typeof organized> => {
      const context = organized();
      context.details.getShowableEventById.mockResolvedValue({
        id: 'e1',
        visibility: 'PUBLIC',
        stats: detailStats,
      } as EventDetail);
      context.repository.isParticipantOf.mockResolvedValue(false);
      context.premium.isPremium.mockResolvedValue(isPremium);
      return context;
    };

    it('goes whole to someone with premium who has no seat', async () => {
      await expect(
        opened(true).service.getEventDetail('e1', viewer),
      ).resolves.toMatchObject({ stats, statsAccess: 'VISIBLE' });
    });

    it.each([
      ['someone without premium', viewer],
      ['a visitor', undefined],
    ])('says to %s only that there is one', async (_name, who) => {
      await expect(
        opened(false).service.getEventDetail('e1', who),
      ).resolves.toMatchObject({ stats: null, statsAccess: 'LOCKED' });
    });

    it('offers nothing while too few people are known', async () => {
      await expect(
        opened(false, null).service.getEventDetail('e1', viewer),
      ).resolves.toMatchObject({ stats: null, statsAccess: 'NOT_OFFERED' });
    });

    it.each([false, true])(
      'is not for a participant, who sees the names (premium %s)',
      async (isPremium) => {
        const { repository, service } = opened(isPremium);
        repository.isParticipantOf.mockResolvedValue(true);

        await expect(
          service.getEventDetail('e1', viewer),
        ).resolves.toMatchObject({ stats: null, statsAccess: 'NOT_OFFERED' });
      },
    );

    it.each(['u1', 'co'])(
      'is not for the organizer %s, who sees the names',
      async (id) => {
        await expect(
          opened(true).service.getEventDetail('e1', { id } as Identity),
        ).resolves.toMatchObject({ stats: null, statsAccess: 'NOT_OFFERED' });
      },
    );
  });

  describe('a group-only event', () => {
    const groupOnly = { visibility: 'GROUP_ONLY' } as EventDetail;
    const groupFacts: EventFacts = {
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'GROUP_ONLY',
      groupId: 'g1',
      inviteToken: null,
      startAt: inAnHour(),
      endAt: inAnHour(),
      approvalMode: 'MANUAL',
      organizerIds: ['organizer'],
      freeSpots: 3,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    };
    const viewer = { id: 'u2' } as Identity;

    it('shows a public event to a visitor without asking the group', async () => {
      const { details, groups, service } = setup();
      const event = { visibility: 'PUBLIC' } as EventDetail;
      details.getShowableEventById.mockResolvedValue(event);

      await expect(service.getEventDetail('e1')).resolves.toMatchObject(event);
      expect(groups.getMemberRole).not.toHaveBeenCalled();
    });

    it('shows it to a member of the group', async () => {
      const { repository, details, groups, service } = setup();
      details.getShowableEventById.mockResolvedValue(groupOnly);
      repository.getEventFacts.mockResolvedValue(groupFacts);
      repository.isInvolvedIn.mockResolvedValue(false);
      groups.getMemberRole.mockResolvedValue('MEMBER');

      await expect(service.getEventDetail('e1', viewer)).resolves.toMatchObject(
        groupOnly,
      );
      expect(groups.getMemberRole).toHaveBeenCalledWith('g1', 'u2');
    });

    it('shows it to someone who left the group but holds a seat', async () => {
      const { repository, details, service } = setup();
      details.getShowableEventById.mockResolvedValue(groupOnly);
      repository.getEventFacts.mockResolvedValue(groupFacts);
      repository.isInvolvedIn.mockResolvedValue(true);

      await expect(service.getEventDetail('e1', viewer)).resolves.toMatchObject(
        groupOnly,
      );
      expect(repository.isInvolvedIn).toHaveBeenCalledWith('e1', 'u2');
    });

    it('shows it to its organizer', async () => {
      const { repository, details, service } = setup();
      details.getShowableEventById.mockResolvedValue(groupOnly);
      repository.getEventFacts.mockResolvedValue(groupFacts);

      await expect(
        service.getEventDetail('e1', { id: 'organizer' } as Identity),
      ).resolves.toMatchObject(groupOnly);
    });

    it.each([
      ['a visitor', undefined],
      ['someone outside the group', viewer],
    ])('hides it from %s as not found', async (_name, who) => {
      const { repository, details, service } = setup();
      details.getShowableEventById.mockResolvedValue(groupOnly);
      repository.getEventFacts.mockResolvedValue(groupFacts);
      repository.isInvolvedIn.mockResolvedValue(false);

      await expect(service.getEventDetail('e1', who)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('loads the facts once for the organizers of an event a member may report', async () => {
      const { repository, details, groups, service } = setup();
      details.getShowableEventById.mockResolvedValue(groupOnly);
      repository.getEventFacts.mockResolvedValue(groupFacts);
      repository.isInvolvedIn.mockResolvedValue(false);
      groups.getMemberRole.mockResolvedValue('MEMBER');

      await expect(
        service.getVisibleEventOrganizerIds('e1', viewer),
      ).resolves.toEqual(['organizer']);
      expect(repository.getEventFacts).toHaveBeenCalledTimes(1);
    });

    it('gives its seat facts to a member only', async () => {
      const { repository, details, groups, service } = setup();
      const seatFacts = { ...groupFacts, hasSeat: false, isSubstitute: false };
      details.getShowableEventSeatFacts.mockResolvedValue(seatFacts);
      repository.isInvolvedIn.mockResolvedValue(false);

      await expect(
        service.getVisibleEventSeatFacts('e1', 'u2'),
      ).resolves.toBeNull();

      groups.getMemberRole.mockResolvedValue('MEMBER');
      await expect(service.getVisibleEventSeatFacts('e1', 'u2')).resolves.toBe(
        seatFacts,
      );
    });
  });

  // The opens of the detail counted for the statistics.
  describe('isViewCounted', () => {
    const now = new Date('2030-01-20T12:00:00Z');
    const detail = {
      visibility: 'PUBLIC',
      status: 'PUBLISHED',
      endAt: new Date('2030-01-20T14:00:00Z'),
    } as EventDetail;
    const opened = (
      event: EventDetail | null = detail,
    ): ReturnType<typeof organized> => {
      const context = organized();
      context.details.getShowableEventById.mockResolvedValue(event);
      return context;
    };

    it('counts a visitor and someone who does not organize the event', async () => {
      const { service } = opened();

      await expect(
        service.isViewCounted('e1', undefined, undefined, now),
      ).resolves.toBe(true);
      await expect(
        service.isViewCounted('e1', { id: 'u9' } as Identity, undefined, now),
      ).resolves.toBe(true);
    });

    it.each(['u1', 'co'])('does not count the organizer %s', async (id) => {
      const { service } = opened();

      await expect(
        service.isViewCounted('e1', { id } as Identity, undefined, now),
      ).resolves.toBe(false);
    });

    it.each<[string, Partial<EventDetail>]>([
      ['is over', { endAt: now }],
      ['was cancelled', { status: 'CANCELLED' }],
    ])('does not count once the event %s', async (_, change) => {
      const { service } = opened({ ...detail, ...change });

      await expect(
        service.isViewCounted('e1', undefined, undefined, now),
      ).resolves.toBe(false);
    });

    it('does not find an event the viewer may not see', async () => {
      const { service } = opened(null);

      await expect(
        service.isViewCounted('e1', undefined, undefined, now),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getGroupEvents', () => {
    const page = { items: [], total: 0 };
    const now = new Date('2030-01-01T12:00:00Z');

    it('gives a member the group-only events too', async () => {
      const { lists, groups, service } = setup();
      groups.getMemberRole.mockResolvedValue('MEMBER');
      lists.getGroupEvents.mockResolvedValue(page);

      await expect(
        service.getGroupEvents('g1', { id: 'u1' } as Identity, 'past', 10, now),
      ).resolves.toBe(page);
      expect(lists.getGroupEvents).toHaveBeenCalledWith(
        'g1',
        {
          period: 'past',
          visibilities: ['PUBLIC', 'GROUP_ONLY'],
          now,
          hiddenOrganizerIds: [],
        },
        { limit: GROUP_EVENTS_PAGE_SIZE, offset: 10 },
      );
      expect(groups.assertPublicGroup).not.toHaveBeenCalled();
    });

    it('shows the events of a group that decides on requests only as a number', async () => {
      const { lists, groups, service } = setup();
      groups.assertPublicGroup.mockResolvedValue({
        approvalMode: 'APPROVAL',
      } as Awaited<ReturnType<typeof groups.assertPublicGroup>>);
      lists.countGroupEvents.mockResolvedValue(5);

      for (const period of ['upcoming', 'past'] as const) {
        await expect(
          service.getGroupEvents('g1', undefined, period, 0, now),
        ).resolves.toEqual({ items: [], total: 0, hiddenCount: 5 });
      }
      expect(lists.getGroupEvents).not.toHaveBeenCalled();
    });

    it('gives anyone else the upcoming public events of a public group', async () => {
      const { lists, groups, service } = setup();
      groups.assertPublicGroup.mockResolvedValue({
        approvalMode: 'OPEN',
      } as Awaited<ReturnType<typeof groups.assertPublicGroup>>);
      lists.getGroupEvents.mockResolvedValue(page);

      await service.getGroupEvents('g1', undefined, 'upcoming', 0, now);

      expect(groups.assertPublicGroup).toHaveBeenCalledWith('g1', undefined);
      expect(lists.getGroupEvents).toHaveBeenCalledWith(
        'g1',
        {
          period: 'upcoming',
          visibilities: ['PUBLIC'],
          now,
          hiddenOrganizerIds: [],
        },
        { limit: GROUP_EVENTS_PAGE_SIZE, offset: 0 },
      );
    });

    it('gives a non-member the public past events and only the count of the group-only ones', async () => {
      const { lists, groups, service } = setup();
      groups.assertPublicGroup.mockResolvedValue({
        approvalMode: 'OPEN',
      } as Awaited<ReturnType<typeof groups.assertPublicGroup>>);
      lists.getGroupEvents.mockResolvedValue(page);
      lists.countGroupEvents.mockResolvedValue(3);

      await expect(
        service.getGroupEvents('g1', { id: 'u1' } as Identity, 'past', 0, now),
      ).resolves.toEqual({ ...page, hiddenCount: 3 });
      expect(groups.assertPublicGroup).toHaveBeenCalled();
      expect(lists.getGroupEvents).toHaveBeenCalledWith(
        'g1',
        expect.objectContaining({ period: 'past', visibilities: ['PUBLIC'] }),
        { limit: GROUP_EVENTS_PAGE_SIZE, offset: 0 },
      );
      expect(lists.countGroupEvents).toHaveBeenCalledWith(
        'g1',
        expect.objectContaining({ visibilities: ['GROUP_ONLY'] }),
      );
    });

    it('answers not found to a non-member asking for the past of a group without a public page', async () => {
      const { lists, groups, service } = setup();
      groups.assertPublicGroup.mockRejectedValue(new NotFoundException());

      await expect(
        service.getGroupEvents('g1', { id: 'u1' } as Identity, 'past', 0, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(lists.getGroupEvents).not.toHaveBeenCalled();
    });

    it('answers not found for a group without a public page', async () => {
      const { lists, groups, service } = setup();
      groups.assertPublicGroup.mockRejectedValue(new NotFoundException());

      await expect(
        service.getGroupEvents('g1', undefined, 'upcoming', 0, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(lists.getGroupEvents).not.toHaveBeenCalled();
    });
  });

  // ADR-0051: a freed seat goes to the first substitutes; the people
  // watching a full event hear when one is still free after that.
  describe('fillFreedSpots', () => {
    const full: EventFacts = {
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      inviteToken: null,
      startAt: inAnHour(),
      endAt: new Date(inAnHour().getTime() + 3600 * 1000),
      approvalMode: 'MANUAL',
      organizerIds: ['organizer', 'co-organizer'],
      freeSpots: 1,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    };
    const freed = { freeSpotsBefore: 0, freeSpotsAfter: 1 };

    const watching = (
      watcherIds: string[],
      facts: EventFacts = full,
    ): ReturnType<typeof setup> => {
      const context = setup();
      context.repository.getEventFacts.mockResolvedValue(facts);
      context.repository.getFreeSpotWatcherIds.mockResolvedValue(watcherIds);
      return context;
    };

    it('tells everyone watching when the full event gets a free seat', async () => {
      const { notifications, service } = watching(['w1', 'w2']);

      await service.fillFreedSpots('e1', freed, { id: 'leaver' });

      expect(notifications.notifySpotAvailable).toHaveBeenCalledTimes(1);
      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith({
        event: full,
        watcherIds: ['w1', 'w2'],
        freedBy: { id: 'leaver' },
      });
    });

    it.each([
      ['more seats free up on an event that has one', 1, 3],
      ['the event stays full', 0, 0],
      ['a seat is taken', 1, 0],
    ])('tells nobody when %s', async (_, freeSpotsBefore, freeSpotsAfter) => {
      const { repository, notifications, service } = watching(['w1']);

      await service.fillFreedSpots(
        'e1',
        { freeSpotsBefore, freeSpotsAfter },
        null,
      );

      expect(repository.getFreeSpotWatcherIds).not.toHaveBeenCalled();
      expect(notifications.notifySpotAvailable).not.toHaveBeenCalled();
    });

    it.each<[string, Partial<EventFacts>]>([
      ['cancelled', { status: 'CANCELLED' }],
      ['hidden by an administrator', { isHidden: true }],
      ['started', { startAt: new Date(NOW - 1000) }],
    ])('tells nobody about an event that is %s', async (_, change) => {
      const { notifications, service } = watching(['w1'], {
        ...full,
        ...change,
      });

      await service.fillFreedSpots('e1', freed, null, new Date(NOW));

      expect(notifications.notifySpotAvailable).not.toHaveBeenCalled();
    });

    // The repository already leaves out people with a seat or a waiting or
    // rejected request; the service asks it for this event and adds nobody.
    it('tells only the watchers the repository finds for the event', async () => {
      const { repository, notifications, service } = watching(['w1']);

      await service.fillFreedSpots('e1', freed, null);

      expect(repository.getFreeSpotWatcherIds).toHaveBeenCalledWith('e1');
      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ watcherIds: ['w1'] }),
      );
    });

    it('leaves out whoever freed the seat and the organizers', async () => {
      const { notifications, service } = watching([
        'leaver',
        'co-organizer',
        'w1',
      ]);

      await service.fillFreedSpots('e1', freed, { id: 'leaver' });

      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ watcherIds: ['w1'] }),
      );
    });

    it('gives the freed seats to the substitutes and tells them and the organizers', async () => {
      const { repository, notifications, service } = watching(['w1']);
      repository.promoteSubstitutes.mockResolvedValue({
        promotedIds: ['s1'],
        freeSpots: 0,
      });

      await service.fillFreedSpots(
        'e1',
        freed,
        { id: 'leaver' },
        new Date(NOW),
      );

      expect(repository.promoteSubstitutes).toHaveBeenCalledWith(
        'e1',
        new Date(NOW),
      );
      expect(notifications.notifySubstitutesPromoted).toHaveBeenCalledWith({
        event: full,
        substituteIds: ['s1'],
      });
      // The seat went to the substitute: nothing is free to watch for.
      expect(notifications.notifySpotAvailable).not.toHaveBeenCalled();
    });

    it('tells the watchers about a seat still free after the substitutes', async () => {
      const { repository, notifications, service } = watching(['w1']);
      repository.promoteSubstitutes.mockResolvedValue({
        promotedIds: ['s1'],
        freeSpots: 1,
      });

      await service.fillFreedSpots(
        'e1',
        { freeSpotsBefore: 0, freeSpotsAfter: 2 },
        null,
      );

      expect(notifications.notifySubstitutesPromoted).toHaveBeenCalled();
      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ watcherIds: ['w1'] }),
      );
    });

    it('tells nobody of no promotion when no substitute moved up', async () => {
      const { notifications, service } = watching([]);

      await service.fillFreedSpots('e1', freed, null);

      expect(notifications.notifySubstitutesPromoted).not.toHaveBeenCalled();
    });

    it('does not look for substitutes when no seat is free', async () => {
      const { repository, service } = watching(['w1']);

      await service.fillFreedSpots(
        'e1',
        { freeSpotsBefore: 1, freeSpotsAfter: 0 },
        null,
      );

      expect(repository.promoteSubstitutes).not.toHaveBeenCalled();
    });

    // An account deleted, an event back from hiding: the seats were not
    // counted, so the watchers hear nothing.
    it('gives uncounted seats to the substitutes without telling the watchers', async () => {
      const { repository, notifications, service } = watching(['w1']);
      repository.promoteSubstitutes.mockResolvedValue({
        promotedIds: ['s1'],
        freeSpots: 1,
      });

      await service.fillFreedSpots('e1', null, null);

      expect(notifications.notifySubstitutesPromoted).toHaveBeenCalled();
      expect(notifications.notifySpotAvailable).not.toHaveBeenCalled();
    });

    it('leaves out a watcher blocked from an organizer', async () => {
      const repository = mock<EventRepository>();
      const details = mock<EventDetailRepository>();
      const lists = mock<EventListRepository>();
      const landing = mock<EventLandingRepository>();
      const administration = mock<EventAdministrationRepository>();
      repository.promoteSubstitutes.mockResolvedValue({
        promotedIds: [],
        freeSpots: 1,
      });
      repository.getEventFacts.mockResolvedValue(full);
      repository.getFreeSpotWatcherIds.mockResolvedValue(['w1', 'blocked']);
      const notifications = mock<NotificationsService>();
      const blocks = mock<UserBlockVisibility>();
      blocks.hiddenFor.mockImplementation((userId) =>
        Promise.resolve(userId === 'blocked' ? ['co-organizer'] : []),
      );
      const premium = mock<PremiumStatus>();
      premium.premiumAmong.mockResolvedValue(new Set());
      const service = new EventsService(
        repository,
        administration,
        landing,
        lists,
        details,
        mock<ActivitiesService>(),
        mock<CancellationReasonsService>(),
        notifications,
        mock<GroupsService>(),
        blocks,
        premium,
        mock<FreeSpotNoticeRepository>(),
      );

      await service.fillFreedSpots('e1', freed, null);

      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ watcherIds: ['w1'] }),
      );
    });

    it('leaves out a watcher who left the group of a group-only event', async () => {
      const { repository, groups, notifications, service } = watching(
        ['member', 'gone'],
        { ...full, visibility: 'GROUP_ONLY', groupId: 'g1' },
      );
      groups.getMemberRole.mockImplementation((_groupId, userId) =>
        Promise.resolve(userId === 'member' ? 'MEMBER' : null),
      );
      repository.isInvolvedIn.mockResolvedValue(false);

      await service.fillFreedSpots('e1', freed, null);

      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ watcherIds: ['member'] }),
      );
    });

    describe('with a head start for premium', () => {
      const now = new Date(NOW);
      const tomorrow = { ...full, startAt: new Date(NOW + 24 * 3600 * 1000) };
      const withPremium = (
        facts: EventFacts = tomorrow,
      ): ReturnType<typeof setup> => {
        const context = watching(['w1', 'gold', 'leaver'], facts);
        context.premium.premiumAmong.mockResolvedValue(new Set(['gold']));
        return context;
      };

      it('tells premium now and saves the notice for the others', async () => {
        const { notifications, freeSpotNotices, service } = withPremium();

        await service.fillFreedSpots('e1', freed, { id: 'leaver' }, now);

        expect(notifications.notifySpotAvailable).toHaveBeenCalledTimes(1);
        expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
          expect.objectContaining({ watcherIds: ['gold'] }),
        );
        expect(freeSpotNotices.schedule).toHaveBeenCalledWith(
          { eventId: 'e1', skippedUserIds: ['gold', 'leaver'] },
          new Date(NOW + 15 * 60 * 1000),
        );
      });

      it('tells everyone at once when the event starts within 2 hours', async () => {
        const { notifications, freeSpotNotices, service } = withPremium({
          ...full,
          startAt: new Date(NOW + 2 * 3600 * 1000),
        });

        await service.fillFreedSpots('e1', freed, { id: 'leaver' }, now);

        expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
          expect.objectContaining({ watcherIds: ['w1', 'gold'] }),
        );
        expect(freeSpotNotices.schedule).not.toHaveBeenCalled();
        // An older notice still waiting would tell them a second time.
        expect(freeSpotNotices.cancel).toHaveBeenCalledWith('e1');
      });

      it('tells those with premium when the others hear', async () => {
        const { notifications, service } = withPremium();

        await service.fillFreedSpots('e1', freed, { id: 'leaver' }, now);

        expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
          expect.objectContaining({
            watcherIds: ['gold'],
            othersToldAt: new Date(NOW + 15 * 60 * 1000),
          }),
        );
      });

      // Else the missing time would say that nobody without premium watches.
      it('says so also when nobody else watches', async () => {
        const { premium, notifications, freeSpotNotices, service } =
          withPremium();
        premium.premiumAmong.mockResolvedValue(new Set(['w1', 'gold']));

        await service.fillFreedSpots('e1', freed, { id: 'leaver' }, now);

        const endsAt = new Date(NOW + 15 * 60 * 1000);
        expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
          expect.objectContaining({
            watcherIds: ['w1', 'gold'],
            othersToldAt: endsAt,
          }),
        );
        expect(freeSpotNotices.schedule).toHaveBeenCalledWith(
          { eventId: 'e1', skippedUserIds: ['w1', 'gold', 'leaver'] },
          endsAt,
        );
      });

      // While others have a head start, the seat is no news to the rest.
      it('holds a freed seat back from who did not hear first, until the end', async () => {
        const { freeSpotNotices, service } = withPremium();
        const skippedUserIds = ['gold'];
        freeSpotNotices.getWaitingOf.mockResolvedValue([
          { eventId: 'running', skippedUserIds, dueAt: new Date(NOW + 60_000) },
          { eventId: 'ended', skippedUserIds, dueAt: now },
        ]);
        const ids = ['running', 'ended', 'none'];

        await expect(
          service.withoutRunningHeadStart(ids, 'plain', now),
        ).resolves.toEqual(['ended', 'none']);
        await expect(
          service.withoutRunningHeadStart(ids, 'gold', now),
        ).resolves.toEqual(ids);
      });

      describe('getHeadStartUntil', () => {
        const dueAt = new Date(NOW + 60 * 1000);
        const waiting = { eventId: 'e1', skippedUserIds: ['gold'], dueAt };

        it('says when the others hear to someone who heard first', async () => {
          const { freeSpotNotices, service } = withPremium();
          freeSpotNotices.getWaiting.mockResolvedValue(waiting);

          await expect(
            service.getHeadStartUntil('e1', 'gold', now),
          ).resolves.toEqual(dueAt);
        });

        it.each<[string, string, typeof waiting | null, Date]>([
          ['to someone without it', 'w1', waiting, now],
          ['once the others heard', 'gold', null, now],
          ['once it is over', 'gold', waiting, dueAt],
        ])('says nothing %s', async (_, userId, notice, at) => {
          const { freeSpotNotices, service } = withPremium();
          freeSpotNotices.getWaiting.mockResolvedValue(notice);

          await expect(
            service.getHeadStartUntil('e1', userId, at),
          ).resolves.toBeNull();
        });
      });

      it('then tells the others, without those who heard already', async () => {
        const { notifications, service } = withPremium();

        await service.notifyWaitingWatchers(
          { eventId: 'e1', skippedUserIds: ['gold', 'leaver'] },
          now,
        );

        expect(notifications.notifySpotAvailable).toHaveBeenCalledWith({
          event: tomorrow,
          watcherIds: ['w1'],
          freedBy: null,
        });
      });

      it.each<[string, Partial<EventFacts>]>([
        ['was taken meanwhile', { freeSpots: 0 }],
        ['belongs to a waiting substitute', { substituteCount: 1 }],
        ['is on a cancelled event', { status: 'CANCELLED' }],
        ['is on an event that has started', { startAt: new Date(NOW - 1) }],
      ])('tells the others nothing when the seat %s', async (_, change) => {
        const { notifications, service } = withPremium({
          ...tomorrow,
          ...change,
        });

        await service.notifyWaitingWatchers(
          { eventId: 'e1', skippedUserIds: ['gold'] },
          now,
        );

        expect(notifications.notifySpotAvailable).not.toHaveBeenCalled();
      });
    });

    // ADR-0015: the change is saved; a missing notification is the worst case.
    it('never fails the change that freed the seat', async () => {
      const { repository, notifications, service } = watching([]);
      repository.getFreeSpotWatcherIds.mockRejectedValue(new Error('down'));
      const logged = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      await expect(
        service.fillFreedSpots('e1', freed, null),
      ).resolves.toBeUndefined();
      expect(notifications.notifySpotAvailable).not.toHaveBeenCalled();
      expect(logged).toHaveBeenCalled();
      logged.mockRestore();
    });
  });

  describe('updateEvent', () => {
    const organizer = { id: 'u1' } as Identity;

    it('saves the changes of the organizer', async () => {
      const { repository, service } = organized();
      const event = anEvent();
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event,
        freeSpotsBefore: event.freeSpots,
      });
      const data = input();

      await expect(service.updateEvent(organizer, 'e1', data)).resolves.toEqual(
        event,
      );
      expect(repository.updateEvent).toHaveBeenCalledWith(
        'e1',
        data,
        expect.any(Date),
      );
    });

    // The form sends the photo back with every edit; it must not be re-encoded.
    it('leaves the photo as it is when the edit sends the same one', async () => {
      const { repository, service } = organized();
      const photo = 'data:image/webp;base64,AAAA';
      const event = anEvent({ imageUrl: photo });
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event,
        freeSpotsBefore: event.freeSpots,
      });

      await service.updateEvent(organizer, 'e1', {
        ...input(),
        imageUrl: photo,
      });

      expect(repository.updateEvent).toHaveBeenCalledWith(
        'e1',
        expect.objectContaining({ imageUrl: photo }),
        expect.any(Date),
      );
    });

    // An edit without groups keeps the event's, which must still fit.
    it('refuses fewer seats outside the app than the kept groups hold', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(
        anEvent({
          externalOccupiedSpots: 4,
          externalGroups: [{ gender: 'FEMALE', age: 30, count: 4 }],
        }),
      );

      const error: unknown = await service
        .updateEvent(organizer, 'e1', { ...input(), externalOccupiedSpots: 3 })
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(BadRequestException);
      // The codes, once each; the English only in the message.
      expect((error as BadRequestException).getResponse()).toEqual({
        statusCode: 400,
        code: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
        violations: ['EXTERNAL_GROUPS_ABOVE_OCCUPIED'],
        message:
          'externalGroups must not hold more people than externalOccupiedSpots',
      });
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('accepts fewer seats with new groups that fit into them', async () => {
      const { repository, service } = organized();
      const event = anEvent({
        externalOccupiedSpots: 4,
        externalGroups: [{ gender: 'FEMALE', age: 30, count: 4 }],
      });
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event,
        freeSpotsBefore: event.freeSpots,
      });
      const data = {
        ...input(),
        externalOccupiedSpots: 3,
        externalGroups: [{ gender: 'FEMALE' as const, age: 30, count: 3 }],
      };

      await service.updateEvent(organizer, 'e1', data);

      expect(repository.updateEvent).toHaveBeenCalledWith(
        'e1',
        data,
        expect.any(Date),
      );
    });

    // The same 404 as a missing event, so nobody learns it is there.
    it('answers 404 to someone who does not organize it', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.updateEvent({ id: 'stranger' } as Identity, 'e1', input()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getEventById).not.toHaveBeenCalled();
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    // ADR-0005: a co-organizer edits the event like the main organizer.
    it('saves the changes of a co-organizer', async () => {
      const { repository, service } = organized();
      const event = anEvent();
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event,
        freeSpotsBefore: event.freeSpots,
      });

      await expect(
        service.updateEvent({ id: 'co' } as Identity, 'e1', input()),
      ).resolves.toEqual(event);
      expect(repository.updateEvent).toHaveBeenCalled();
    });

    // ADR-0015: the approved participants hear about a moved time or
    // place; the people waiting for a decision do not, they have no seat yet.
    it('tells the approved participants when the time or the place moved', async () => {
      const { repository, notifications, service } = organized();
      const event = anEvent();
      const moved = anEvent({
        startAt: new Date(event.startAt.getTime() + 3600 * 1000),
      });
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event: moved,
        freeSpotsBefore: moved.freeSpots,
      });
      repository.getEventAudience.mockResolvedValue({
        participantIds: ['p1', 'p2'],
        applicantIds: ['a1'],
        waitlistedIds: ['s1'],
      });

      await service.updateEvent(organizer, 'e1', input());

      // ADR-0051: the substitutes too, the applicants not.
      expect(notifications.notifyEventChanged).toHaveBeenCalledWith({
        event: moved,
        changes: ['TIME'],
        participantIds: ['p1', 'p2', 's1'],
        changedBy: organizer,
      });
      // The waiting invitations name the old time.
      expect(notifications.withdrawEventPromotion).toHaveBeenCalledWith(moved);
    });

    // A larger maximum, or fewer seats taken outside the app.
    it('tells the watchers when the edit frees a seat on a full event', async () => {
      const { repository, notifications, service } = organized();
      const event = anEvent({ freeSpots: 0 });
      const larger = anEvent({ maxParticipants: 14, freeSpots: 2 });
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event: larger,
        freeSpotsBefore: 0,
      });
      repository.getEventFacts.mockResolvedValue({
        id: 'e1',
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        groupId: null,
        inviteToken: null,
        startAt: larger.startAt,
        endAt: larger.endAt,
        approvalMode: 'MANUAL',
        organizerIds: ['u1'],
        freeSpots: 2,
        isHidden: false,
        allowsSubstitutes: true,
        maxSubstitutes: null,
        substituteCount: 0,
      });
      repository.getFreeSpotWatcherIds.mockResolvedValue(['w1']);

      await service.updateEvent(organizer, 'e1', {
        ...input(),
        maxParticipants: 14,
      });

      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ watcherIds: ['w1'], freedBy: organizer }),
      );
    });

    it('tells nobody about an edit that kept the time and the place', async () => {
      const { repository, notifications, service } = organized();
      const event = anEvent();
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event: { ...event, title: 'Páteční florbal' },
        freeSpotsBefore: event.freeSpots,
      });

      await service.updateEvent(organizer, 'e1', input());

      expect(notifications.notifyEventChanged).not.toHaveBeenCalled();
      expect(repository.getEventAudience).not.toHaveBeenCalled();
    });

    it('reports a missing event as not found', async () => {
      const { repository, service } = organized();
      repository.getEventFacts.mockResolvedValue(null);

      await expect(
        service.updateEvent(organizer, 'nope', input()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses an event that has started', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(
        anEvent({ startAt: new Date(Date.now() - 1000) }),
      );

      await expect(
        service.updateEvent(organizer, 'e1', input()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('refuses a cancelled event', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(
        anEvent({ status: 'CANCELLED' }),
      );

      await expect(
        service.updateEvent(organizer, 'e1', input()),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a capacity below the occupied seats', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(
        anEvent({ approvedCount: 6, occupiedSpots: 10 }),
      );

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          minParticipants: 2,
          maxParticipants: 9,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('applies the rules of a new event to the change', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          startAt: new Date(Date.now() - 1000),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('edits an online event without an address', async () => {
      const { repository, service } = organized();
      const event = anEvent({ venueType: 'ONLINE', location: null });
      repository.getEventById.mockResolvedValue(event);
      repository.updateEvent.mockResolvedValue({
        ok: true,
        event,
        freeSpotsBefore: event.freeSpots,
      });

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          venueType: 'ONLINE',
          location: undefined,
        }),
      ).resolves.toEqual(event);
    });

    it('refuses an address sent as null for an event at a place', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          location: null as unknown as undefined,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('refuses an address for an online event', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(
        anEvent({ venueType: 'ONLINE', location: null }),
      );

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          venueType: 'ONLINE',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('refuses turning an online event into a place', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(
        anEvent({ venueType: 'ONLINE', location: null }),
      );

      await expect(
        service.updateEvent(organizer, 'e1', input()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateEvent).not.toHaveBeenCalled();
    });

    it('refuses an event at a place without an address', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          location: undefined,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('reports a change that stopped being allowed during the write', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());
      repository.updateEvent.mockResolvedValue({
        ok: false,
        violation: 'MAX_BELOW_OCCUPIED',
      });

      await expect(
        service.updateEvent(organizer, 'e1', input()),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a new activity that is retired', async () => {
      const { repository, service } = organized(false);
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.updateEvent(organizer, 'e1', {
          ...input(),
          activityId: 'a2',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('cancelEvent', () => {
    const organizer = { id: 'u1' } as Identity;
    const data = {
      cancellationReasonId: 'r1',
      cancellationNote: 'Zavřená hala',
    };

    it('cancels a published event of the organizer', async () => {
      const { repository, service } = organized();
      const cancelled = anEvent({ status: 'CANCELLED' });
      repository.getEventById.mockResolvedValue(anEvent());
      repository.cancelEvent.mockResolvedValue({ ok: true, event: cancelled });

      await expect(service.cancelEvent(organizer, 'e1', data)).resolves.toEqual(
        cancelled,
      );
      expect(repository.cancelEvent).toHaveBeenCalledWith(
        'e1',
        data,
        expect.any(Date),
      );
    });

    // ADR-0015: the people with a seat, the ones still waiting, and the
    // substitutes (ADR-0051).
    it('tells the participants, the waiting applicants and the substitutes', async () => {
      const { repository, notifications, service } = organized();
      const cancelled = anEvent({ status: 'CANCELLED' });
      repository.getEventById.mockResolvedValue(anEvent());
      repository.cancelEvent.mockResolvedValue({ ok: true, event: cancelled });
      repository.getEventAudience.mockResolvedValue({
        participantIds: ['p1'],
        applicantIds: ['a1'],
        waitlistedIds: ['s1'],
      });

      await service.cancelEvent(organizer, 'e1', data);

      expect(notifications.notifyEventCancelled).toHaveBeenCalledWith({
        event: cancelled,
        participantIds: ['p1'],
        applicantIds: ['a1'],
        waitlistedIds: ['s1'],
        cancelledBy: organizer,
      });
      // The invitations go, from the queue and from the bell.
      expect(notifications.withdrawEventPromotion).toHaveBeenCalledWith(
        cancelled,
        { isEventGone: true },
      );
    });

    // The same 404 as a missing event, so nobody learns it is there.
    it('answers 404 to someone who does not organize it', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.cancelEvent({ id: 'stranger' } as Identity, 'e1', data),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.cancelEvent).not.toHaveBeenCalled();
    });

    // ADR-0005: only the main organizer calls an event off; a co-organizer
    // sees the event, so a 403 tells them nothing new.
    it('refuses a co-organizer', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.cancelEvent({ id: 'co' } as Identity, 'e1', data),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.cancelEvent).not.toHaveBeenCalled();
    });

    it.each([
      ['has started', { startAt: new Date(Date.now() - 1000) }],
      ['is already cancelled', { status: 'CANCELLED' as const }],
      ['is a draft', { status: 'DRAFT' as const }],
    ])('refuses an event that %s', async (_, override) => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent(override));

      await expect(
        service.cancelEvent(organizer, 'e1', data),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.cancelEvent).not.toHaveBeenCalled();
    });

    it('reports a cancel that lost the race to another one', async () => {
      const { repository, service } = organized();
      repository.getEventById.mockResolvedValue(anEvent());
      repository.cancelEvent.mockResolvedValue({
        ok: false,
        violation: 'EVENT_NOT_CANCELLABLE',
      });

      await expect(
        service.cancelEvent(organizer, 'e1', data),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a reason that does not exist', async () => {
      const { repository, service } = organized(true, false);
      repository.getEventById.mockResolvedValue(anEvent());

      await expect(
        service.cancelEvent(organizer, 'e1', data),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.cancelEvent).not.toHaveBeenCalled();
    });
  });

  describe('getOrganizedEvent', () => {
    const facts: EventFacts = {
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      inviteToken: null,
      startAt: inAnHour(),
      endAt: new Date(inAnHour().getTime() + 3600 * 1000),
      approvalMode: 'MANUAL',
      organizerIds: ['organizer', 'co-organizer'],
      freeSpots: 3,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    };

    it.each(['organizer', 'co-organizer'])(
      'gives the event to its %s',
      async (id) => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);

        await expect(
          service.getOrganizedEvent('e1', { id } as Identity),
        ).resolves.toEqual(facts);
        expect(repository.getEventFacts).toHaveBeenCalledWith('e1');
      },
    );

    // 404, not 403: a stranger must not learn the event is there.
    it('answers 404 to someone who does not organize it', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);

      await expect(
        service.getOrganizedEvent('e1', { id: 'stranger' } as Identity),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers 404 for an event that does not exist', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(null);

      await expect(
        service.getOrganizedEvent('e1', { id: 'organizer' } as Identity),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getParticipantInfo', () => {
    const facts = (
      overrides: Partial<EventSeatFacts> = {},
    ): EventSeatFacts => ({
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      inviteToken: null,
      startAt: inAnHour(),
      endAt: inAnHour(),
      approvalMode: 'MANUAL',
      organizerIds: ['u1'],
      freeSpots: 3,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
      hasSeat: false,
      isSubstitute: false,
      ...overrides,
    });
    const info = {
      venueType: 'PLACE' as const,
      location: null,
      organizerName: 'Jana',
      externalChatUrl: 'https://chat.whatsapp.com/abc',
      contact: '+420 777 123 456',
      accessNote: 'Kód od vrátnice 1234.',
    };

    it('gives the contacts to a person holding a seat', async () => {
      const { details, service } = setup();
      details.getShowableEventSeatFacts.mockResolvedValue(
        facts({ hasSeat: true, isSubstitute: false }),
      );
      details.getParticipantInfo.mockResolvedValue(info);

      await expect(
        service.getParticipantInfo({ id: 'u2' } as Identity, 'e1'),
      ).resolves.toBe(info);
    });

    it('gives them to the organizer without a seat', async () => {
      const { details, service } = setup();
      details.getShowableEventSeatFacts.mockResolvedValue(facts());
      details.getParticipantInfo.mockResolvedValue(info);

      await expect(
        service.getParticipantInfo({ id: 'u1' } as Identity, 'e1'),
      ).resolves.toBe(info);
    });

    it('refuses anyone else and never reads the contacts', async () => {
      const { details, service } = setup();
      details.getShowableEventSeatFacts.mockResolvedValue(facts());

      await expect(
        service.getParticipantInfo({ id: 'u2' } as Identity, 'e1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(details.getParticipantInfo).not.toHaveBeenCalled();
    });

    it('keeps the contacts of a cancelled or finished event to itself', async () => {
      const { details, service } = setup();
      details.getShowableEventSeatFacts.mockResolvedValue(
        facts({ hasSeat: true, status: 'CANCELLED' }),
      );
      await expect(
        service.getParticipantInfo({ id: 'u2' } as Identity, 'e1'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      details.getShowableEventSeatFacts.mockResolvedValue(
        facts({ hasSeat: true, endAt: new Date(Date.now() - 1000) }),
      );
      await expect(
        service.getParticipantInfo({ id: 'u2' } as Identity, 'e1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(details.getParticipantInfo).not.toHaveBeenCalled();
    });

    it('says not found for an event that is not public', async () => {
      const { details, service } = setup();
      details.getShowableEventSeatFacts.mockResolvedValue(null);

      await expect(
        service.getParticipantInfo({ id: 'u2' } as Identity, 'e1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getManagedEvent', () => {
    const facts = (organizerIds: string[]): EventFacts => ({
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      inviteToken: null,
      startAt: inAnHour(),
      endAt: new Date(inAnHour().getTime() + 3600 * 1000),
      approvalMode: 'MANUAL',
      organizerIds,
      freeSpots: 8,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    });

    it('gives a co-organizer the whole event', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts(['u1', 'co']));
      const event = anEvent();
      repository.getEventById.mockResolvedValue(event);

      await expect(
        service.getManagedEvent({ id: 'co' } as Identity, 'e1'),
      ).resolves.toEqual(event);
    });

    it('answers 404 to someone who does not organize it', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts(['u1']));

      await expect(
        service.getManagedEvent({ id: 'stranger' } as Identity, 'e1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getEventById).not.toHaveBeenCalled();
    });
  });

  // A landing row that fails is null so the others still show, but the
  // reason is logged.
  describe('getLandingEventIds', () => {
    it('gives null for a failed row, logs why and keeps the other rows', async () => {
      const { landing, service } = setup();
      const failure = new Error('db down');
      landing.getLandingEventIds
        .mockRejectedValueOnce(failure)
        .mockResolvedValueOnce(['e1']);
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      const rows = await service.getLandingEventIds([
        { order: 'soonest', limit: 5 },
        { order: 'soonest', limit: 5 },
      ] as LandingEventSelection[]);

      expect(rows).toEqual([null, ['e1']]);
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('Landing row'),
        failure.stack,
      );
      logError.mockRestore();
    });
  });

  describe('updateExternalOccupiedSpots', () => {
    const organizer = { id: 'u1' } as Identity;
    const facts: EventFacts = {
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      inviteToken: null,
      startAt: inAnHour(),
      endAt: new Date(inAnHour().getTime() + 3600 * 1000),
      approvalMode: 'MANUAL',
      organizerIds: ['u1'],
      freeSpots: 2,
      isHidden: false,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    };
    const violationsOf = async (
      promise: Promise<unknown>,
    ): Promise<string[]> => {
      const error = await promise.catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(BadRequestException);
      return (
        (error as BadRequestException).getResponse() as {
          violations: string[];
        }
      ).violations;
    };

    it('saves the new number and notifies nobody', async () => {
      const { repository, notifications, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);
      repository.getEventById.mockResolvedValue(
        anEvent({ approvedCount: 6, externalOccupiedSpots: 4 }),
      );
      const saved = anEvent({ approvedCount: 6, externalOccupiedSpots: 6 });
      repository.updateExternalOccupiedSpots.mockResolvedValue({
        ok: true,
        event: saved,
        freeSpotsBefore: saved.freeSpots,
      });

      await expect(
        service.updateExternalOccupiedSpots(organizer, 'e1', {
          externalOccupiedSpots: 6,
        }),
      ).resolves.toBe(saved);
      expect(repository.updateExternalOccupiedSpots).toHaveBeenCalledWith(
        'e1',
        { externalOccupiedSpots: 6 },
        expect.any(Date),
      );
      expect(notifications.notifyEventChanged).not.toHaveBeenCalled();
    });

    // Fewer seats taken outside the app free one on a full event.
    it('tells the watchers when fewer outside seats free one up', async () => {
      const { repository, notifications, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);
      repository.getEventById.mockResolvedValue(
        anEvent({ approvedCount: 6, externalOccupiedSpots: 6, freeSpots: 0 }),
      );
      repository.updateExternalOccupiedSpots.mockResolvedValue({
        ok: true,
        event: anEvent({
          approvedCount: 6,
          externalOccupiedSpots: 4,
          freeSpots: 2,
        }),
        freeSpotsBefore: 0,
      });
      repository.getFreeSpotWatcherIds.mockResolvedValue(['w1']);

      await service.updateExternalOccupiedSpots(organizer, 'e1', {
        externalOccupiedSpots: 4,
      });

      expect(notifications.notifySpotAvailable).toHaveBeenCalledWith({
        event: facts,
        watcherIds: ['w1'],
        freedBy: organizer,
      });
    });

    it('refuses more than the maximum leaves and saves nothing', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);
      repository.getEventById.mockResolvedValue(
        anEvent({ approvedCount: 6, externalOccupiedSpots: 4 }),
      );

      await expect(
        violationsOf(
          service.updateExternalOccupiedSpots(organizer, 'e1', {
            externalOccupiedSpots: 7,
          }),
        ),
      ).resolves.toEqual(['MAX_BELOW_OCCUPIED']);
      expect(repository.updateExternalOccupiedSpots).not.toHaveBeenCalled();
    });

    it('refuses an event that has started', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);
      repository.getEventById.mockResolvedValue(
        anEvent({ startAt: new Date(Date.now() - 1000) }),
      );

      await expect(
        violationsOf(
          service.updateExternalOccupiedSpots(organizer, 'e1', {
            externalOccupiedSpots: 1,
          }),
        ),
      ).resolves.toEqual(['EVENT_NOT_CHANGEABLE']);
    });

    // A seat approved between the read and the write.
    it('reports what the guarded write refused', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);
      repository.getEventById.mockResolvedValue(anEvent());
      repository.updateExternalOccupiedSpots.mockResolvedValue({
        ok: false,
        violation: 'MAX_BELOW_OCCUPIED',
      });

      await expect(
        violationsOf(
          service.updateExternalOccupiedSpots(organizer, 'e1', {
            externalOccupiedSpots: 8,
          }),
        ),
      ).resolves.toEqual(['MAX_BELOW_OCCUPIED']);
    });

    // ADR-0039: the composition of the people outside the app.
    describe('with the groups outside the app', () => {
      const described = anEvent({
        approvedCount: 0,
        externalOccupiedSpots: 5,
        externalGroups: [
          { gender: 'MALE', age: 25, count: 3 },
          { gender: 'FEMALE', age: 30, count: 2 },
        ],
      });

      it('refuses fewer seats than the groups hold, until they are changed', async () => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);
        repository.getEventById.mockResolvedValue(described);

        await expect(
          violationsOf(
            service.updateExternalOccupiedSpots(organizer, 'e1', {
              externalOccupiedSpots: 3,
            }),
          ),
        ).resolves.toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
        expect(repository.updateExternalOccupiedSpots).not.toHaveBeenCalled();
      });

      it('saves fewer seats together with groups that fit into them', async () => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);
        repository.getEventById.mockResolvedValue(described);
        repository.updateExternalOccupiedSpots.mockResolvedValue({
          ok: true,
          event: described,
          freeSpotsBefore: described.freeSpots,
        });
        const change = {
          externalOccupiedSpots: 3,
          externalGroups: [{ gender: 'MALE' as const, age: 25, count: 3 }],
        };

        await service.updateExternalOccupiedSpots(organizer, 'e1', change);

        expect(repository.updateExternalOccupiedSpots).toHaveBeenCalledWith(
          'e1',
          change,
          expect.any(Date),
        );
      });

      it('refuses new groups holding more people than the seats', async () => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);
        repository.getEventById.mockResolvedValue(described);

        await expect(
          violationsOf(
            service.updateExternalOccupiedSpots(organizer, 'e1', {
              externalOccupiedSpots: 5,
              externalGroups: [{ gender: 'MALE', age: 25, count: 6 }],
            }),
          ),
        ).resolves.toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
        expect(repository.updateExternalOccupiedSpots).not.toHaveBeenCalled();
      });

      // The participants page sends the groups alone.
      it('passes groups sent alone on, checked against the seats the event has', async () => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);
        repository.getEventById.mockResolvedValue(described);
        repository.updateExternalOccupiedSpots.mockResolvedValue({
          ok: true,
          event: described,
          freeSpotsBefore: described.freeSpots,
        });
        const change = {
          externalGroups: [{ gender: 'FEMALE' as const, age: 30, count: 5 }],
        };

        await service.updateExternalOccupiedSpots(organizer, 'e1', change);

        expect(repository.updateExternalOccupiedSpots).toHaveBeenCalledWith(
          'e1',
          change,
          expect.any(Date),
        );
      });

      it('refuses groups sent alone holding more people than the seats', async () => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);
        repository.getEventById.mockResolvedValue(described);

        await expect(
          violationsOf(
            service.updateExternalOccupiedSpots(organizer, 'e1', {
              externalGroups: [{ gender: 'MALE', age: 25, count: 6 }],
            }),
          ),
        ).resolves.toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
        expect(repository.updateExternalOccupiedSpots).not.toHaveBeenCalled();
      });

      // Another organizer changed the groups between the read and the write.
      it('reports the groups the guarded write found too large', async () => {
        const { repository, service } = setup();
        repository.getEventFacts.mockResolvedValue(facts);
        repository.getEventById.mockResolvedValue(anEvent());
        repository.updateExternalOccupiedSpots.mockResolvedValue({
          ok: false,
          violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
        });

        await expect(
          violationsOf(
            service.updateExternalOccupiedSpots(organizer, 'e1', {
              externalOccupiedSpots: 2,
            }),
          ),
        ).resolves.toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
      });
    });

    it('answers 404 to someone who does not organize it', async () => {
      const { repository, service } = setup();
      repository.getEventFacts.mockResolvedValue(facts);

      await expect(
        service.updateExternalOccupiedSpots(
          { id: 'stranger' } as Identity,
          'e1',
          { externalOccupiedSpots: 1 },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.updateExternalOccupiedSpots).not.toHaveBeenCalled();
    });
  });

  // The administration sees any event, hidden and drafts too, so the
  // only "not found" is an event that does not exist.
  describe('getEventForAdministration', () => {
    it('is not found for an unknown event', async () => {
      const { administration, service } = setup();
      administration.getAdministrationDetail.mockResolvedValue(null);

      await expect(
        service.getEventForAdministration('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('passes the search and page to the repository', async () => {
      const { administration, service } = setup();
      administration.listForAdministration.mockResolvedValue({
        items: [],
        total: 0,
      });

      await service.listEventsForAdministration({
        search: 'florbal',
        offset: 20,
      });

      expect(administration.listForAdministration).toHaveBeenCalledWith({
        search: 'florbal',
        offset: 20,
      });
    });
  });
});
