import { FREE_WATCHED_EVENTS_LIMIT } from '@/modules/event-interest/domain/watch-limit';
import { EventInterestsService } from '@/modules/event-interest/services/event-interests.service';
import {
  eventListFilterViolations,
  EventListItem,
  Page,
} from '@/modules/event/domain/event';
import { FREE_EVENTS_LIMIT } from '@/modules/event/domain/event-limit';
import { EventsService } from '@/modules/event/services/events.service';
import {
  ApplicationStatus,
  applicationStatusOf,
  canBoost,
  FreeLimitsUse,
  isOpenToHost,
  MY_EVENTS_MAX_LIMIT,
  MyEventsPage,
  MyHistoryFilter,
  MyPastEvent,
  MyReminder,
  MySavedEvent,
  MyUpcomingEvent,
  needsPeople,
  upcomingStatusOf,
} from '@/modules/my-events/domain/my-events';
import { MyEventsRepository } from '@/modules/my-events/repositories/my-events.repository';
import { ParticipationRequestsService } from '@/modules/participation-request/services/participation-requests.service';
import { RATING_WINDOW_DAYS } from '@/modules/rating/domain/rating';
import { RatingsService } from '@/modules/rating/services/ratings.service';
import { Identity } from '@/shared/auth/domain/identity';
import { apiError } from '@/shared/http/api-error';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { HttpStatus, Injectable } from '@nestjs/common';

const DAY_MS = 24 * 60 * 60 * 1000;

// The same rule between fields as the public list.
const assertValidFilter = (filter: MyHistoryFilter): void => {
  const violations = eventListFilterViolations(filter);
  if (violations.length > 0) {
    throw apiError(HttpStatus.BAD_REQUEST, violations, {
      message: 'dateFrom must not be after dateTo',
    });
  }
};

// The next page starts after the rows passed, not the rows shown.
const pageOf = <T>(
  items: T[],
  { offset }: Page,
  found: { items: unknown[]; total: number },
): MyEventsPage<T> => {
  const next = offset + found.items.length;
  return {
    items,
    total: found.total,
    nextOffset: found.items.length > 0 && next < found.total ? next : null,
  };
};

@Injectable()
export class MyEventsService {
  constructor(
    private readonly repository: MyEventsRepository,
    private readonly eventsService: EventsService,
    private readonly requestsService: ParticipationRequestsService,
    private readonly ratingsService: RatingsService,
    private readonly interestsService: EventInterestsService,
    private readonly blocks: UserBlockVisibility,
  ) {}

  // One page of what is ahead of the person, soonest first: what they go to,
  // wait for, or organize, with what an organizer has to do about it.
  async getUpcoming(
    user: Identity,
    page: Page,
    now: Date = new Date(),
  ): Promise<MyEventsPage<MyUpcomingEvent>> {
    const found = await this.repository.getPage(user.id, 'ahead', now, page, {
      hiddenOrganizerIds: await this.blocks.hiddenFor(user.id),
    });
    const ids = found.items.map((row) => row.eventId);
    const [events, statuses] = await Promise.all([
      this.cardsById(user, ids),
      this.statusesOf(user, ids),
    ]);
    const openIds = found.items.flatMap(({ eventId, isHost }) => {
      const event = events.get(eventId);
      return isHost && event && isOpenToHost(event, now) ? [eventId] : [];
    });
    const pending = await this.requestsService.countPendingRequests(
      user,
      openIds,
    );
    const items = found.items.flatMap(
      ({ eventId, isHost }): MyUpcomingEvent[] => {
        const event = events.get(eventId);
        const status = isHost
          ? 'HOST'
          : upcomingStatusOf(statuses.get(eventId) ?? null);
        return event && status
          ? [
              {
                status,
                event,
                pendingRequestCount: pending.get(eventId) ?? 0,
                needsPeople: isHost && needsPeople(event, now),
                canBoost: canBoost(event, user.id, now),
              },
            ]
          : [];
      },
    );
    return pageOf(items, page, found);
  }

  // One page of the person's history, latest first: what is over, was called
  // off, or what they were turned down on or signed off from.
  async getHistory(
    user: Identity,
    page: Page,
    filter: MyHistoryFilter,
    now: Date = new Date(),
  ): Promise<MyEventsPage<MyPastEvent>> {
    assertValidFilter(filter);
    const found = await this.repository.getPage(user.id, 'past', now, page, {
      filter,
      hiddenOrganizerIds: await this.blocks.hiddenFor(user.id),
    });
    const ids = found.items.map((row) => row.eventId);
    // The rating rules decide who may still rate whom, not this overview.
    const [events, statuses, toRateOrganizer, toRateParticipants] =
      await Promise.all([
        this.cardsById(user, ids),
        this.statusesOf(user, ids),
        this.ratingsService.getEventsToRateOrganizer(user, ids, now),
        this.ratingsService.getParticipantsToRate(user, ids, now),
      ]);
    const items = found.items.flatMap(
      ({ eventId, isHost, isCancelled }): MyPastEvent[] => {
        const event = events.get(eventId);
        const status = isHost ? null : (statuses.get(eventId) ?? null);
        return event && (isHost || status)
          ? [
              {
                isHost,
                status,
                event,
                isEventCancelled: isCancelled,
                canRateOrganizer: toRateOrganizer.includes(eventId),
                participantsToRate: toRateParticipants.get(eventId) ?? 0,
              },
            ]
          : [];
      },
    );
    return pageOf(items, page, found);
  }

  // What waits for the person across all their events, not just a page of them.
  async getReminders(
    user: Identity,
    now: Date = new Date(),
  ): Promise<MyReminder[]> {
    const [hostedIds, freedIds, endedIds] = await Promise.all([
      this.repository.getHostedNotStarted(user.id, now),
      this.interestsService.getFreedEventIds(user, MY_EVENTS_MAX_LIMIT, now),
      this.repository.getEndedSince(
        user.id,
        new Date(now.getTime() - RATING_WINDOW_DAYS * DAY_MS),
        now,
      ),
    ]);
    const [events, pending, toRateOrganizer, toRateParticipants] =
      await Promise.all([
        this.cardsById(user, [...hostedIds, ...freedIds, ...endedIds]),
        this.requestsService.countPendingRequests(user, hostedIds),
        this.ratingsService.getEventsToRateOrganizer(user, endedIds, now),
        this.ratingsService.getParticipantsToRate(user, endedIds, now),
      ]);
    const remind = (
      kind: MyReminder['kind'],
      ids: readonly string[],
      countOf: (event: EventListItem) => number,
    ): MyReminder[] =>
      ids.flatMap((id) => {
        const event = events.get(id);
        const count = event ? countOf(event) : 0;
        return event && count > 0
          ? [
              {
                kind,
                count,
                event,
                canBoost:
                  kind === 'MISSING_PEOPLE' && canBoost(event, user.id, now),
              },
            ]
          : [];
      });

    return [
      ...remind('JOIN_REQUESTS', hostedIds, ({ id }) => pending.get(id) ?? 0),
      ...remind('MISSING_PEOPLE', hostedIds, (event) =>
        needsPeople(event, now) ? event.minParticipants - event.takenCount : 0,
      ),
      ...remind('FREED_SEAT', freedIds, () => 1),
      ...remind('RATE_ORGANIZER', endedIds, ({ id }) =>
        toRateOrganizer.includes(id) ? 1 : 0,
      ),
      ...remind(
        'RATE_PARTICIPANTS',
        endedIds,
        ({ id }) => toRateParticipants.get(id) ?? 0,
      ),
    ];
  }

  // ADR-0057: how the person stands against the limits without premium. The
  // numbers count what the limits do, not the rows of a filtered list.
  async getFreeLimitsUse(
    user: Identity,
    now: Date = new Date(),
  ): Promise<FreeLimitsUse> {
    const [events, watching] = await Promise.all([
      this.eventsService.countEventsOn(user, now),
      this.interestsService.countWatched(user, now),
    ]);
    return {
      events: { count: events, freeLimit: FREE_EVENTS_LIMIT },
      watching: { count: watching, freeLimit: FREE_WATCHED_EVENTS_LIMIT },
    };
  }

  // One page of the saved events the person still decides about, the watched
  // ones first. Only events they may still see, which `total` counts too.
  async getSaved(
    user: Identity,
    page: Page,
    now: Date = new Date(),
  ): Promise<MyEventsPage<MySavedEvent>> {
    const found = await this.interestsService.getMyPage(user, page, now);
    const events = await this.cardsById(
      user,
      found.items.map((row) => row.eventId),
    );
    // Only a full event still ahead can be watched, so only those are
    // asked about (each look reads visibility, blocks and requests); the rules
    // decide the rest.
    const watchable = await this.interestsService.getWatchableEventIds(
      user,
      [...events.values()]
        .filter(
          (event) =>
            event.startAt.getTime() > now.getTime() &&
            event.takenCount >= event.maxParticipants,
        )
        .map((event) => event.id),
      now,
    );
    const items = found.items.flatMap(
      ({ eventId, watchesFreeSpot, hasFreedSpot }): MySavedEvent[] => {
        const event = events.get(eventId);
        return event
          ? [
              {
                ...event,
                watchesFreeSpot,
                hasFreedSpot,
                canWatchFreeSpot: watchable.has(eventId),
              },
            ]
          : [];
      },
    );
    return pageOf(items, page, found);
  }

  private async cardsById(
    user: Identity,
    eventIds: readonly string[],
  ): Promise<Map<string, EventListItem>> {
    const events = await this.eventsService.getListItemsByIds(
      [...new Set(eventIds)],
      user,
    );
    return new Map(events.map((event) => [event.id, event]));
  }

  private async statusesOf(
    user: Identity,
    eventIds: readonly string[],
  ): Promise<Map<string, ApplicationStatus | null>> {
    const facts = await this.requestsService.getMyApplicationFactsOf(
      user,
      eventIds,
    );
    return new Map(
      facts.map(({ eventId, ...rest }) => [eventId, applicationStatusOf(rest)]),
    );
  }
}
