import {
  EventInterestPage,
  EventInterestState,
  InterestRuleViolation,
  interestRuleViolations,
  WatchRuleViolation,
  watchRuleViolations,
} from '@/modules/event-interest/domain/event-interest';
import { watchLimitOf } from '@/modules/event-interest/domain/watch-limit';
import { EventInterestRepository } from '@/modules/event-interest/repositories/event-interest.repository';
import {
  EventFilter,
  EventSeatFacts,
  Page,
} from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { ParticipationRequestsService } from '@/modules/participation-request/services/participation-requests.service';
import { Identity } from '@/shared/auth/domain/identity';
import { apiError } from '@/shared/http/api-error';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const VIOLATION_MESSAGES: Record<InterestRuleViolation, string> = {
  EVENT_CANCELLED: 'The event was cancelled',
  EVENT_NOT_HELD: 'The event did not take place',
  EVENT_FINISHED: 'The event is over',
  EVENT_STARTED: 'The event has already started',
  IS_ORGANIZER: 'The organizer cannot save their own event',
  EVENT_PRIVATE: 'A private event cannot be saved',
};

const WATCH_VIOLATION_MESSAGES: Record<WatchRuleViolation, string> = {
  EVENT_NOT_FULL: 'The event has a free seat; ask to join instead',
  EVENT_CANCELLED: 'The event was cancelled',
  EVENT_NOT_HELD: 'The event did not take place',
  EVENT_FINISHED: 'The event is over',
  EVENT_STARTED: 'The event has already started',
  IS_ORGANIZER: 'The organizer cannot watch their own event',
  HAS_SEAT: 'You already have a seat at this event',
  IS_SUBSTITUTE: 'You get the next free seat as a substitute already',
  ALREADY_REQUESTED: 'You have already asked to join this event',
  REJECTED_BEFORE: 'Your request to join this event was rejected',
  BLOCKED_ORGANIZER: 'You blocked an organizer of this event',
  EVENT_PRIVATE: 'A private event cannot be watched',
};

// Messages plus the codes, so the client can say why in its language.
const violationsError = <V extends string>(
  violations: V[],
  messages: Record<V, string>,
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, { messages: messages });

// ADR-0030: the signed-in person's "Zajímá mě" list, and the
// watching of a full event for a free seat. Only ever about the person asking:
// nothing here tells anyone who else saved or watches an event, or how many.
@Injectable()
export class EventInterestsService {
  constructor(
    private readonly repository: EventInterestRepository,
    private readonly eventsService: EventsService,
    private readonly requestsService: ParticipationRequestsService,
    private readonly blocks: UserBlockVisibility,
    private readonly premium: PremiumStatus,
  ) {}

  // For the detail: whether the event is on the list and whether it may be
  // saved now; whether it is watched and whether watching may start now. An
  // event the person may not see does not exist, as on the detail.
  async getState(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<EventInterestState> {
    const event = await this.getVisibleEvent(user, eventId);
    const [row, watchViolations] = await Promise.all([
      this.repository.getRow(user.id, eventId),
      this.getWatchViolationsOf(user, event, now),
    ]);
    // Only while the seat is there for them to take.
    const mayTakeSeat =
      row.isWatching &&
      watchViolations.length === 1 &&
      watchViolations[0] === 'EVENT_NOT_FULL';
    return {
      ...row,
      violations: interestRuleViolations(event, user.id, now),
      watchViolations,
      headStartUntil: mayTakeSeat
        ? await this.eventsService.getHeadStartUntil(eventId, user.id, now)
        : null,
    };
  }

  // Saving twice keeps one row (a double tap, two windows).
  async save(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<EventInterestState> {
    const event = await this.getVisibleEvent(user, eventId);
    const violations = interestRuleViolations(event, user.id, now);
    if (violations.length > 0) {
      throw violationsError(violations, VIOLATION_MESSAGES);
    }
    await this.repository.save(user.id, eventId);
    return this.getState(user, eventId, now);
  }

  // Always allowed, whatever happened to the event since, and quiet when it
  // was not on the list: it says nothing about an event the person may not
  // see. The watching goes with it.
  async remove(user: Identity, eventId: string): Promise<void> {
    await this.repository.remove(user.id, eventId);
  }

  // Watch a full event for a free seat; saves it to the list too. Only
  // while being full is the one thing keeping the person from asking to join.
  // Watching twice changes nothing. Without premium only so many at once
  // (ADR-0055); `insteadOf` swaps one the person watches for this one.
  async watch(
    user: Identity,
    eventId: string,
    { insteadOf }: { insteadOf?: string } = {},
    now: Date = new Date(),
  ): Promise<EventInterestState> {
    const event = await this.getVisibleEvent(user, eventId);
    const watchViolations = await this.getWatchViolationsOf(user, event, now);
    if (watchViolations.length > 0) {
      throw violationsError(watchViolations, WATCH_VIOLATION_MESSAGES);
    }
    const [isPremium, hiddenOrganizerIds] = await Promise.all([
      this.premium.isPremium(user.id, now),
      this.blocks.hiddenFor(user.id),
    ]);
    const limit = watchLimitOf(isPremium);
    const watched = await this.repository.watch(user.id, eventId, {
      limit,
      insteadOf,
      hiddenOrganizerIds,
      now,
    });
    if (watched) {
      throw apiError(HttpStatus.BAD_REQUEST, ['WATCH_LIMIT_REACHED'], {
        message: 'No more events may be watched at once without premium',
        details: { limit, watched },
      });
    }
    return {
      isSaved: true,
      isWatching: true,
      violations: interestRuleViolations(event, user.id, now),
      watchViolations,
      headStartUntil: null,
    };
  }

  // Always allowed and quiet, like removing; the event stays on the
  // list.
  async unwatch(user: Identity, eventId: string): Promise<void> {
    await this.repository.unwatch(user.id, eventId);
  }

  // ADR-0057: how many events the person watches that count to the limit
  // without premium, whether they have premium or not.
  async countWatched(user: Identity, now: Date = new Date()): Promise<number> {
    return this.repository.countWatched(user.id, {
      hiddenOrganizerIds: await this.blocks.hiddenFor(user.id),
      now,
    });
  }

  // Which of the person's saved events they may start watching now,
  // for the rows of "Zajímá mě". One look per event; a page is short.
  async getWatchableEventIds(
    user: Identity,
    eventIds: readonly string[],
    now: Date = new Date(),
  ): Promise<Set<string>> {
    const watchable = await Promise.all(
      eventIds.map(async (eventId) =>
        (await this.getWatchViolations(user, eventId, now)).length === 0
          ? [eventId]
          : [],
      ),
    );
    return new Set(watchable.flat());
  }

  // A page of the list for "Moje akce". The caller has checked the filter.
  async getMyPage(
    user: Identity,
    page: Page,
    filter: EventFilter,
    now: Date = new Date(),
  ): Promise<EventInterestPage> {
    return this.repository.getPage(user.id, now, page, {
      ...filter,
      // An event of someone blocked from them is not on the list.
      hiddenOrganizerIds: await this.blocks.hiddenFor(user.id),
    });
  }

  // A private event is never saved, so there is nothing to watch; the
  // events already on the list are never private.
  private getWatchViolationsOf(
    user: Identity,
    event: EventSeatFacts,
    now: Date,
  ): Promise<WatchRuleViolation[]> {
    return event.visibility === 'PRIVATE'
      ? Promise.resolve(['EVENT_PRIVATE'])
      : this.getWatchViolations(user, event.id, now);
  }

  // The rules of joining decide (`watchRuleViolations`); an event the person
  // may not see is not found, as everywhere else.
  private async getWatchViolations(
    user: Identity,
    eventId: string,
    now: Date,
  ): Promise<WatchRuleViolation[]> {
    const join = await this.requestsService.getJoinViolations(
      user,
      eventId,
      now,
    );
    if (!join) throw new NotFoundException('Event not found');
    return watchRuleViolations(join.violations, join.isFull);
  }

  private async getVisibleEvent(
    user: Identity,
    eventId: string,
  ): Promise<EventSeatFacts> {
    const event = await this.eventsService.getVisibleEventSeatFacts(
      eventId,
      user.id,
    );
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }
}
