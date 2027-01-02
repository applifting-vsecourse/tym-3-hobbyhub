import { randomBytes } from 'node:crypto';
import { ActivitiesService } from '@/modules/activity/services/activities.service';
import { CancellationReasonsService } from '@/modules/cancellation-reason/services/cancellation-reasons.service';
import {
  AdminEventDetail,
  AdminEventListItem,
  AdminUserEvents,
  CancelEventData,
  canSeeEvent,
  CreateEventData,
  Event,
  EVENT_IMAGE_MAX_BYTES,
  EventChangeViolation,
  eventChangeViolations,
  EventDetail,
  EventFacts,
  EventListFilter,
  eventListFilterViolations,
  EventListItem,
  EventListPage,
  EventModeration,
  EventModerationViolation,
  eventModerationViolations,
  EventRuleViolation,
  eventRuleViolations,
  EventSeatFacts,
  ExternalSpotsChange,
  externalSpotsViolations,
  GROUP_EVENTS_PAGE_SIZE,
  GroupEventPage,
  GroupEventsPeriod,
  InviteLinkViolation,
  inviteLinkViolations,
  isInviteValid,
  isOrganizerOf,
  LandingCity,
  LandingDayEvents,
  LandingEventSelection,
  moderationConcernsPeople,
  Page,
  ParticipantEventInfo,
  promotesSubstitutes,
  spotBecameFree,
  SpotChange,
  UpdateEventData,
  ViewerEventState,
} from '@/modules/event/domain/event';
import { eventLimitOf } from '@/modules/event/domain/event-limit';
import {
  freeSpotAudience,
  WaitingFreeSpotNotice,
} from '@/modules/event/domain/free-spot-notice';
import { statsViewOf } from '@/modules/event/domain/participant-stats';
import { EventAdministrationRepository } from '@/modules/event/repositories/event-administration.repository';
import { EventDetailRepository } from '@/modules/event/repositories/event-detail.repository';
import { EventLandingRepository } from '@/modules/event/repositories/event-landing.repository';
import { EventListRepository } from '@/modules/event/repositories/event-list.repository';
import { EventRepository } from '@/modules/event/repositories/event.repository';
import { FreeSpotNoticeRepository } from '@/modules/event/repositories/free-spot-notice.repository';
import { GroupsService } from '@/modules/group/services/groups.service';
import { eventChangesOf } from '@/modules/notification/domain/notification';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  AdminListQuery,
  AdminPage,
} from '@/shared/admin-auth/domain/administration';
import { Identity } from '@/shared/auth/domain/identity';
import { emailNotVerifiedException } from '@/shared/auth/errors/email-not-verified.exception';
import { apiError } from '@/shared/http/api-error';
import {
  COVER_MAX_SIDE_PX,
  normalizeImage,
} from '@/shared/image/normalize-image';
import { premiumRequiredException } from '@/shared/premium/premium-required.exception';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

// The same words for a new event, an edit and the participants page.
const EXTERNAL_GROUPS_MESSAGE =
  'externalGroups must not hold more people than externalOccupiedSpots';

const VIOLATION_MESSAGES: Record<EventRuleViolation, string> = {
  START_NOT_IN_FUTURE: 'startAt must be in the future',
  END_NOT_AFTER_START: 'endAt must be after startAt',
  MIN_ABOVE_MAX: 'minParticipants must not exceed maxParticipants',
  OCCUPIED_ABOVE_MAX: 'externalOccupiedSpots must not exceed maxParticipants',
  EXTERNAL_GROUPS_ABOVE_OCCUPIED: EXTERNAL_GROUPS_MESSAGE,
  NOTE_WITHOUT_AMOUNT: 'contributionNote requires contributionAmount',
  POSITION_INCOMPLETE:
    'location.latitude and location.longitude must be sent together',
};

const CHANGE_VIOLATION_MESSAGES: Record<EventChangeViolation, string> = {
  EVENT_HIDDEN: 'An event hidden by an administrator cannot be edited',
  EVENT_NOT_CHANGEABLE: 'The event has started or can no longer be edited',
  EVENT_NOT_CANCELLABLE: 'Only an event that has not started can be cancelled',
  MAX_BELOW_OCCUPIED: 'maxParticipants must not be below the occupied seats',
  EXTERNAL_GROUPS_ABOVE_OCCUPIED: EXTERNAL_GROUPS_MESSAGE,
  VENUE_KIND_CHANGED: 'An online event cannot become a place, or the reverse',
  LOCATION_REQUIRED: 'location is required for an event at a place',
  LOCATION_NOT_ALLOWED: 'an online event has no location',
};

const MODERATION_VIOLATION_MESSAGES: Record<EventModerationViolation, string> =
  {
    EVENT_IS_DRAFT: 'A draft is not public and cannot be hidden',
    EVENT_ALREADY_HIDDEN: 'The event is already hidden',
    EVENT_NOT_HIDDEN: 'The event is not hidden',
  };

const INVITE_LINK_VIOLATION_MESSAGES: Record<InviteLinkViolation, string> = {
  EVENT_NOT_PRIVATE: 'Only a private event has an invite link',
  EVENT_OVER: 'The event is over and its invite link no longer works',
};

const inviteLinkViolationsError = (
  violations: InviteLinkViolation[],
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: INVITE_LINK_VIOLATION_MESSAGES,
  });

// ADR-0035: 192 random bits, 32 characters that are safe in a URL.
const newInviteToken = (): string => randomBytes(24).toString('base64url');

const moderationViolationsError = (
  violations: EventModerationViolation[],
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: MODERATION_VIOLATION_MESSAGES,
  });

// Messages plus the codes, so the client can say why in its language.
const changeViolationsError = (
  violations: EventChangeViolation[],
): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: CHANGE_VIOLATION_MESSAGES,
  });

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly eventRepository: EventRepository,
    private readonly eventAdministrationRepository: EventAdministrationRepository,
    private readonly eventLandingRepository: EventLandingRepository,
    private readonly eventListRepository: EventListRepository,
    private readonly eventDetailRepository: EventDetailRepository,
    private readonly activitiesService: ActivitiesService,
    private readonly cancellationReasonsService: CancellationReasonsService,
    private readonly notificationsService: NotificationsService,
    private readonly groupsService: GroupsService,
    private readonly blocks: UserBlockVisibility,
    private readonly premium: PremiumStatus,
    private readonly freeSpotNotices: FreeSpotNoticeRepository,
  ) {}

  // The cards of events another module already picked, with the badge of
  // their organizers when the viewer is signed in.
  async getListItemsByIds(
    ids: string[],
    viewer?: Pick<Identity, 'id'>,
  ): Promise<EventListItem[]> {
    if (ids.length === 0) return [];
    return this.withOrganizerBadge(
      await this.eventListRepository.getListItemsByIds(ids),
      viewer,
    );
  }

  // ADR-0041: who has premium is for the signed-in only, so a visitor's cards
  // do not carry the field at all. One query for the whole page.
  private async withOrganizerBadge(
    items: EventListItem[],
    viewer: Pick<Identity, 'id'> | undefined,
    now: Date = new Date(),
  ): Promise<EventListItem[]> {
    if (!viewer || items.length === 0) return items;
    const premium = await this.premium.premiumAmong(
      [...new Set(items.map((item) => item.organizerId))],
      now,
    );
    return items.map((item) => ({
      ...item,
      isOrganizerPremium: premium.has(item.organizerId),
    }));
  }

  async createEvent(user: Identity, data: CreateEventData): Promise<Event> {
    // Publishing needs a verified e-mail.
    if (!user.emailVerified) {
      throw emailNotVerifiedException('publishing an event');
    }
    const now = new Date();
    // A private event is a premium feature; only creating one is.
    const isPrivate = data.visibility === 'PRIVATE';
    const isPremium = await this.premium.isPremium(user.id, now);
    if (isPrivate && !isPremium) {
      throw premiumRequiredException('creating a private event');
    }
    const violations = eventRuleViolations(data, now);
    if (violations.length > 0) {
      // Same shape as class-validator's errors, so the client reads both alike.
      throw apiError(HttpStatus.BAD_REQUEST, violations, {
        messages: VIOLATION_MESSAGES,
      });
    }
    if (!(await this.activitiesService.isAvailable(data.activityId))) {
      throw apiError(HttpStatus.BAD_REQUEST, ['ACTIVITY_NOT_AVAILABLE'], {
        message: 'Activity does not exist or is no longer offered',
      });
    }
    const limit = eventLimitOf(isPremium);
    const event = await this.eventRepository.createPublishedEvent(
      {
        ...(await this.withNormalizedImage(data)),
        // The organizer is whoever is signed in, never the request body.
        organizerId: user.id,
        publishedAt: now,
        inviteToken: isPrivate ? newInviteToken() : null,
      },
      limit,
    );
    if (!event) {
      throw apiError(HttpStatus.BAD_REQUEST, ['EVENT_LIMIT_REACHED'], {
        message: 'No more events may be on at once without premium',
        details: {
          limit,
          events: await this.eventRepository.listEventsOn(user.id, now),
        },
      });
    }
    return event;
  }

  // ADR-0057: how many of the person's events count to the limit without
  // premium, whether they have premium or not.
  async countEventsOn(user: Identity, now: Date = new Date()): Promise<number> {
    return this.eventRepository.countEventsOn(user.id, now);
  }

  // ADR-0035: the invite link of a private event, for its organizers;
  // to anyone else the event does not exist. Null when the link is off.
  async getInviteToken(
    user: Identity,
    id: string,
    now: Date = new Date(),
  ): Promise<string | null> {
    return (await this.getEventWithInviteLink(user, id, now)).inviteToken;
  }

  // A new invite link; the old one stops working at once. Whoever has a
  // seat or a pending request keeps it.
  async renewInviteToken(
    user: Identity,
    id: string,
    now: Date = new Date(),
  ): Promise<string> {
    await this.getEventWithInviteLink(user, id, now);
    const token = newInviteToken();
    await this.saveInviteToken(id, token, now);
    return token;
  }

  // Nobody new gets in until the organizers make a new link.
  async disableInviteToken(
    user: Identity,
    id: string,
    now: Date = new Date(),
  ): Promise<void> {
    await this.getEventWithInviteLink(user, id, now);
    await this.saveInviteToken(id, null, now);
  }

  private async getEventWithInviteLink(
    user: Identity,
    id: string,
    now: Date,
  ): Promise<EventFacts> {
    const event = await this.getOrganizedEvent(id, user);
    const violations = inviteLinkViolations(event, now);
    if (violations.length > 0) throw inviteLinkViolationsError(violations);
    return event;
  }

  private async saveInviteToken(
    id: string,
    token: string | null,
    now: Date,
  ): Promise<void> {
    // The write repeats the check: the event may have ended meanwhile.
    if (!(await this.eventRepository.setInviteToken(id, token, now))) {
      throw inviteLinkViolationsError(['EVENT_OVER']);
    }
  }

  // Any of the organizers changes an event (ADR-0005), and only
  // until it starts.
  async updateEvent(
    user: Identity,
    id: string,
    data: UpdateEventData,
  ): Promise<Event> {
    const event = await this.getManagedEvent(user, id);
    const now = new Date();
    // A rule of both kinds may name the same code (the external groups).
    const violations = new Set([
      ...eventChangeViolations(
        event,
        {
          kind: 'update',
          maxParticipants: data.maxParticipants,
          externalOccupiedSpots: data.externalOccupiedSpots,
          venueType: data.venueType,
          hasLocation: data.location != null,
          isAddressPublic: data.isAddressPublic,
        },
        now,
      ),
      // An edit without groups keeps the event's, which must still fit.
      ...eventRuleViolations(
        {
          ...data,
          externalGroups: data.externalGroups ?? event.externalGroups,
        },
        now,
      ),
    ]);
    if (violations.size > 0) {
      throw apiError(HttpStatus.BAD_REQUEST, [...violations], {
        messages: { ...CHANGE_VIOLATION_MESSAGES, ...VIOLATION_MESSAGES },
      });
    }
    if (
      data.activityId !== event.activity.id &&
      !(await this.activitiesService.isAvailable(data.activityId))
    ) {
      throw apiError(HttpStatus.BAD_REQUEST, ['ACTIVITY_NOT_AVAILABLE'], {
        message: 'Activity does not exist or is no longer offered',
      });
    }
    // The write repeats the checks that other requests can change meanwhile.
    const result = await this.eventRepository.updateEvent(
      id,
      await this.withNormalizedImage(data, event.imageUrl),
      now,
    );
    if (!result.ok) {
      throw apiError(HttpStatus.BAD_REQUEST, [result.violation], {
        messages: CHANGE_VIOLATION_MESSAGES,
      });
    }
    // The people who go hear about a moved time or place, once the
    // change is saved (ADR-0015). Other edits are theirs to discover.
    const changes = eventChangesOf(event, result.event);
    if (changes.length > 0) {
      // The invitations still waiting name the old time and city.
      await this.notificationsService.withdrawEventPromotion(result.event);
      const { participantIds, waitlistedIds } =
        await this.eventRepository.getEventAudience(id);
      // ADR-0051: the substitutes may get a seat any time, so they
      // hear it too.
      await this.notificationsService.notifyEventChanged({
        event: result.event,
        changes,
        participantIds: [...participantIds, ...waitlistedIds],
        changedBy: user,
      });
    }
    // A larger maximum, or fewer seats taken outside the app.
    await this.fillFreedSpots(
      id,
      {
        freeSpotsBefore: result.freeSpotsBefore,
        freeSpotsAfter: result.event.freeSpots,
      },
      user,
    );
    return result.event;
  }

  async cancelEvent(
    user: Identity,
    id: string,
    data: CancelEventData,
  ): Promise<Event> {
    // ADR-0005: only the main organizer calls an event off.
    const event = await this.getEventOfMainOrganizer(user, id);
    const now = new Date();
    const violations = eventChangeViolations(event, { kind: 'cancel' }, now);
    if (violations.length > 0) {
      throw apiError(HttpStatus.BAD_REQUEST, violations, {
        messages: CHANGE_VIOLATION_MESSAGES,
      });
    }
    if (
      !(await this.cancellationReasonsService.isAvailable(
        data.cancellationReasonId,
      ))
    ) {
      throw apiError(
        HttpStatus.BAD_REQUEST,
        ['CANCELLATION_REASON_NOT_AVAILABLE'],
        {
          message: 'Cancellation reason does not exist',
        },
      );
    }
    const result = await this.eventRepository.cancelEvent(id, data, now);
    if (!result.ok) {
      throw apiError(HttpStatus.BAD_REQUEST, [result.violation], {
        messages: CHANGE_VIOLATION_MESSAGES,
      });
    }
    // Nobody is invited to a cancelled event any more.
    await this.notificationsService.withdrawEventPromotion(result.event, {
      isEventGone: true,
    });
    // The participants and the people still waiting came for nothing.
    const audience = await this.eventRepository.getEventAudience(id);
    await this.notificationsService.notifyEventCancelled({
      event: result.event,
      ...audience,
      cancelledBy: user,
    });
    return result.event;
  }

  // The seats taken outside the app, changed on the participants page
  // by any of the organizers, and with them who those people are (left
  // out, the event keeps its groups). The people who go hear nothing: who goes
  // is unchanged for them. Those watching a full event do.
  async updateExternalOccupiedSpots(
    user: Identity,
    id: string,
    change: ExternalSpotsChange,
    now: Date = new Date(),
  ): Promise<Event> {
    const event = await this.getManagedEvent(user, id);
    const violations = externalSpotsViolations(event, change, now);
    if (violations.length > 0) throw changeViolationsError(violations);
    // The write repeats the checks: a seat may have been approved, or the
    // groups changed by another organizer, meanwhile.
    const result = await this.eventRepository.updateExternalOccupiedSpots(
      id,
      change,
      now,
    );
    if (!result.ok) throw changeViolationsError([result.violation]);
    await this.fillFreedSpots(
      id,
      {
        freeSpotsBefore: result.freeSpotsBefore,
        freeSpotsAfter: result.event.freeSpots,
      },
      user,
      now,
    );
    return result.event;
  }

  // Called after a change of the seats is saved, wherever it happened
  // (a seat given back, a larger maximum, fewer seats taken outside the app,
  // a seat cancelled by a block or a deleted account, an event back from
  // hiding). ADR-0051: the free seats go to the first substitutes, who
  // hear so, and the organizers with them. When a seat is still free after
  // that and the event was full before the change, the people watching it hear
  // so: those with premium now, the others after the head start
  // (`freeSpotAudience`). Whoever freed the seat is not told, and nobody is
  // named: the notification has no actor. Never throws: the change is saved,
  // the worst case is a seat a substitute gets with the next change, or a
  // missing notification (ADR-0015).
  async fillFreedSpots(
    eventId: string,
    // Null: seats may have freed without being counted (an account deleted,
    // an event back from hiding); they go to the substitutes, and the
    // watchers are not told.
    change: SpotChange | null,
    freedBy: { id: string } | null,
    now: Date = new Date(),
  ): Promise<void> {
    if (change && change.freeSpotsAfter <= 0) return;
    try {
      const promotion = await this.eventRepository.promoteSubstitutes(
        eventId,
        now,
      );
      if (promotion.promotedIds.length > 0) {
        const event = await this.eventRepository.getEventFacts(eventId);
        if (!event) return;
        await this.notificationsService.notifySubstitutesPromoted({
          event,
          substituteIds: promotion.promotedIds,
        });
      }
      if (
        !change ||
        !spotBecameFree({
          freeSpotsBefore: change.freeSpotsBefore,
          freeSpotsAfter: promotion.freeSpots,
        })
      ) {
        return;
      }
      const watched = await this.freeSpotWatchers(
        eventId,
        freedBy ? [freedBy.id] : [],
        now,
      );
      if (!watched) return;
      const { facts, watcherIds } = watched;
      const { first, laterAt } = freeSpotAudience({
        watcherIds,
        premiumIds: await this.premium.premiumAmong(watcherIds, now),
        startAt: facts.startAt,
        now,
      });
      // Saved before anyone hears: a head start nobody follows up on would
      // leave the others without the news.
      if (laterAt) {
        await this.freeSpotNotices.schedule(
          {
            eventId,
            skippedUserIds: freedBy ? [...first, freedBy.id] : first,
          },
          laterAt,
        );
      } else {
        await this.freeSpotNotices.cancel(eventId);
      }
      await this.notificationsService.notifySpotAvailable({
        event: facts,
        watcherIds: first,
        freedBy,
        ...(laterAt && { othersToldAt: laterAt }),
      });
    } catch (error) {
      this.logger.error(
        `Could not fill the free seats of event ${eventId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // The head start is over: everyone else still watching hears about the
  // seat, if it is still free and no substitute waits for it. Never throws, like `fillFreedSpots`.
  async notifyWaitingWatchers(
    { eventId, skippedUserIds }: WaitingFreeSpotNotice,
    now: Date = new Date(),
  ): Promise<void> {
    try {
      const watched = await this.freeSpotWatchers(eventId, skippedUserIds, now);
      if (!watched) return;
      if (watched.facts.freeSpots <= watched.facts.substituteCount) return;
      await this.notificationsService.notifySpotAvailable({
        event: watched.facts,
        watcherIds: watched.watcherIds,
        freedBy: null,
      });
    } catch (error) {
      this.logSpotNoticeFailure(eventId, error);
    }
  }

  // Until when the person knows about a free seat before the others do; null
  // when they heard with everyone, or everyone has heard by now.
  async getHeadStartUntil(
    eventId: string,
    userId: string,
    now: Date = new Date(),
  ): Promise<Date | null> {
    const waiting = await this.freeSpotNotices.getWaiting(eventId);
    return waiting !== null &&
      waiting.dueAt.getTime() > now.getTime() &&
      waiting.skippedUserIds.includes(userId)
      ? waiting.dueAt
      : null;
  }

  // Which of these events' watchers have been told about a free seat by now,
  // as far as this person goes: while the head start of others runs, the seat
  // is no news to them yet.
  async withoutRunningHeadStart(
    eventIds: readonly string[],
    userId: string,
    now: Date = new Date(),
  ): Promise<string[]> {
    const waiting = await this.freeSpotNotices.getWaitingOf(eventIds);
    const held = new Set(
      waiting
        .filter(
          ({ dueAt, skippedUserIds }) =>
            dueAt.getTime() > now.getTime() && !skippedUserIds.includes(userId),
        )
        .map(({ eventId }) => eventId),
    );
    return eventIds.filter((eventId) => !held.has(eventId));
  }

  private logSpotNoticeFailure(eventId: string, error: unknown): void {
    this.logger.error(
      `Could not tell the watchers of event ${eventId} about a free seat`,
      error instanceof Error ? error.stack : String(error),
    );
  }

  // Who may hear about a free seat on the event right now, or null when it
  // is not published, is hidden or has started: those who watch it, may still
  // see it and have no seat, without the organizers and `skippedUserIds`.
  private async freeSpotWatchers(
    eventId: string,
    skippedUserIds: readonly string[],
    now: Date,
  ): Promise<{ facts: EventFacts; watcherIds: string[] } | null> {
    const facts = await this.eventRepository.getEventFacts(eventId);
    if (!facts || !promotesSubstitutes(facts, now)) return null;
    const candidateIds = (
      await this.eventRepository.getFreeSpotWatcherIds(eventId)
    ).filter(
      (watcherId) =>
        !skippedUserIds.includes(watcherId) && !isOrganizerOf(facts, watcherId),
    );
    const watcherIds = (
      await Promise.all(
        candidateIds.map(async (watcherId) =>
          (await this.mayStillSee(facts, watcherId)) ? [watcherId] : [],
        ),
      )
    ).flat();
    return { facts, watcherIds };
  }

  // The checks of `getVisibleEventSeatFacts` for facts already loaded:
  // nobody blocked from an organizer, and a group-only event only for
  // those `canSeeEvent` lets in.
  private async mayStillSee(
    facts: EventFacts,
    userId: string,
  ): Promise<boolean> {
    const hidden = await this.blocks.hiddenFor(userId);
    if (
      facts.organizerIds.some((organizerId) => hidden.includes(organizerId))
    ) {
      return false;
    }
    return this.canSee(facts, userId);
  }

  // The whole event for any of its organizers (the participants page, the
  // edit form); to anyone else it does not exist.
  async getManagedEvent(user: Identity, id: string): Promise<Event> {
    await this.getOrganizedEvent(id, user);
    return this.getEvent(id);
  }

  // ADR-0005: the whole event for what only its main organizer does (cancel,
  // top, promote). Anyone who does not organize it gets the same 404 as for a
  // missing event; a co-organizer, who sees the event anyway, is refused.
  async getEventOfMainOrganizer(user: Identity, id: string): Promise<Event> {
    const event = await this.getManagedEvent(user, id);
    if (event.organizerId !== user.id) {
      throw apiError(HttpStatus.FORBIDDEN, ['NOT_MAIN_ORGANIZER'], {
        message: 'Only the main organizer can do this',
      });
    }
    return event;
  }

  async getEvent(id: string): Promise<Event> {
    const event = await this.eventRepository.getEventById(id);
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  // The photo is stored as the server decoded and wrote it, not as the
  // client sent it; an id of one of the app's covers passes as it is. The
  // photo the event already has is left alone: the edit form sends it back
  // with every change, and writing it again would wear it down each time.
  private async withNormalizedImage<T extends { imageUrl?: string | null }>(
    data: T,
    current: string | null = null,
  ): Promise<T> {
    if (!data.imageUrl || data.imageUrl === current) return data;
    const result = await normalizeImage(
      data.imageUrl,
      COVER_MAX_SIDE_PX,
      EVENT_IMAGE_MAX_BYTES,
    );
    if (!result.ok) {
      throw apiError(HttpStatus.BAD_REQUEST, [result.violation], {
        message:
          result.violation === 'IMAGE_TOO_LARGE'
            ? 'The photo is too large'
            : 'The photo is not a valid WebP image',
      });
    }
    return { ...data, imageUrl: result.image };
  }

  // The ids of the landing rows, one list per selection and in its
  // order, without the events of people blocked from the viewer. A row
  // whose query fails is null, so the others still show.
  async getLandingEventIds(
    selections: LandingEventSelection[],
    viewer?: Identity,
    now: Date = new Date(),
  ): Promise<(string[] | null)[]> {
    const hidden = await this.blocks.hiddenFor(viewer?.id);
    return Promise.all(
      selections.map((selection) =>
        this.eventLandingRepository
          .getLandingEventIds(now, selection, hidden, viewer?.id)
          .catch((error: unknown) => {
            this.logger.error(
              `Landing row (order ${selection.order}) failed`,
              error instanceof Error ? error.stack : String(error),
            );
            return null;
          }),
      ),
    );
  }

  // The landing page's week day by day, by the same rules as its rows.
  async getLandingDays(
    days: string[],
    perDay: number,
    viewer?: Identity,
    now: Date = new Date(),
  ): Promise<LandingDayEvents[]> {
    return this.eventLandingRepository.getLandingDays(
      now,
      days,
      perDay,
      await this.blocks.hiddenFor(viewer?.id),
      viewer?.id,
    );
  }

  // The cities a visitor may pick for "near", most events first.
  async getLandingCities(
    limit: number,
    viewer?: Identity,
    now: Date = new Date(),
  ): Promise<LandingCity[]> {
    return this.eventLandingRepository.getLandingCities(
      now,
      await this.blocks.hiddenFor(viewer?.id),
      limit,
    );
  }

  // What the person already is on these events.
  getViewerStates(
    eventIds: string[],
    userId: string,
  ): Promise<Map<string, ViewerEventState>> {
    return this.eventListRepository.getViewerStates(eventIds, userId);
  }

  // Without the events of people blocked from the one asking.
  async getUpcomingPublicEvents(
    page: Page,
    filter: EventListFilter = { activityIds: [] },
    now: Date = new Date(),
    viewer?: Identity,
  ): Promise<EventListPage> {
    const filterViolations = eventListFilterViolations(filter);
    if (filterViolations.length > 0) {
      throw apiError(HttpStatus.BAD_REQUEST, filterViolations, {
        message:
          'A range must not start after it ends (dateFrom/dateTo, priceFrom/priceTo, durationHoursFrom/durationHoursTo, capacityFrom/capacityTo)',
      });
    }
    const events = await this.eventListRepository.getUpcomingPublicEvents(
      now,
      page,
      {
        ...filter,
        hiddenOrganizerIds: await this.blocks.hiddenFor(viewer?.id),
      },
    );
    return {
      ...events,
      items: await this.withOrganizerBadge(events.items, viewer, now),
    };
  }

  // Events like the one in the detail. Whoever may open the detail gets it
  // (a 404 otherwise, the same as the detail); what is offered is only what the
  // public list would show them: public, upcoming, with a free seat, and not
  // of someone blocked from them.
  async getSimilarEvents(
    id: string,
    viewer?: Identity,
    now: Date = new Date(),
    invite?: string,
  ): Promise<EventListItem[]> {
    await this.loadVisibleEvent(id, viewer, invite, now);
    return this.eventListRepository.getSimilarEvents(
      id,
      now,
      await this.blocks.hiddenFor(viewer?.id),
    );
  }

  // The exact address and the contacts, for the organizers and the
  // people holding a seat. Everyone else is told no, never the data.
  async getParticipantInfo(
    user: Identity,
    id: string,
  ): Promise<ParticipantEventInfo> {
    const facts = await this.getVisibleEventSeatFacts(id, user.id);
    if (!facts) throw new NotFoundException('Event not found');
    // Only while the event is on: a cancelled or finished one keeps its
    // address and contacts to itself.
    if (facts.status !== 'PUBLISHED' || facts.endAt.getTime() <= Date.now()) {
      throw apiError(HttpStatus.FORBIDDEN, ['EVENT_NOT_ON'], {
        message: 'The event is no longer on',
      });
    }
    if (!facts.hasSeat && !isOrganizerOf(facts, user.id)) {
      throw apiError(HttpStatus.FORBIDDEN, ['NOT_PARTICIPANT'], {
        message: 'Only the organizer and approved participants can see this',
      });
    }
    const info = await this.eventDetailRepository.getParticipantInfo(id);
    if (!info) throw new NotFoundException('Event not found');
    return info;
  }

  // The detail: what a visitor may see, nothing of the organizer's private
  // data. A group-only or a private event (also with its
  // `invite`) only for those `canSeeEvent` lets in; to anyone else it does not
  // exist. One an administrator hid exists only for its organizers, who also
  // see why (ADR-0022). The composition of the participants depends on who asks
  // (`statsViewOf`).
  async getEventDetail(
    id: string,
    viewer?: Identity,
    invite?: string,
    now: Date = new Date(),
  ): Promise<EventDetail> {
    const { event, loadFacts } = await this.loadVisibleEvent(
      id,
      viewer,
      invite,
      now,
    );
    return {
      ...event,
      ...statsViewOf(event.stats, {
        seesNames: await this.seesNames(id, viewer, loadFacts),
        isPremium:
          viewer !== undefined &&
          (await this.premium.isPremium(viewer.id, now)),
      }),
    };
  }

  private async seesNames(
    eventId: string,
    viewer: Identity | undefined,
    loadFacts: () => Promise<EventFacts | null>,
  ): Promise<boolean> {
    if (!viewer) return false;
    const facts = await loadFacts();
    return (
      (facts !== null && isOrganizerOf(facts, viewer.id)) ||
      this.eventRepository.isParticipantOf(eventId, viewer.id)
    );
  }

  // ADR-0023: who organizes an event the viewer may report, which is
  // any event whose detail they may open. Anything else does not exist for
  // them, the same 404 as the detail.
  async getVisibleEventOrganizerIds(
    id: string,
    viewer: Identity,
    invite?: string,
  ): Promise<readonly string[]> {
    const { loadFacts } = await this.loadVisibleEvent(id, viewer, invite);
    const facts = await loadFacts();
    if (!facts) throw new NotFoundException('Event not found');
    return facts.organizerIds;
  }

  // Whether opening the detail counts in the statistics of the event: by
  // someone who does not organize it, while it is ahead or on. What people look
  // up after the end (ratings, who was there) says nothing about the interest.
  async isViewCounted(
    id: string,
    viewer: Identity | undefined,
    invite: string | undefined,
    now: Date = new Date(),
  ): Promise<boolean> {
    const { event, loadFacts } = await this.loadVisibleEvent(
      id,
      viewer,
      invite,
      now,
    );
    if (event.status !== 'PUBLISHED' || event.endAt <= now) return false;
    if (!viewer) return true;
    const facts = await loadFacts();
    return facts !== null && !isOrganizerOf(facts, viewer.id);
  }

  // The detail with the checks of `getEventDetail`. The facts are loaded at
  // most once, and only when a check needs them; the caller may ask for them
  // too through `loadFacts`.
  private async loadVisibleEvent(
    id: string,
    viewer?: Identity,
    invite?: string,
    now: Date = new Date(),
  ): Promise<{
    event: EventDetail;
    loadFacts: () => Promise<EventFacts | null>;
  }> {
    let facts: Promise<EventFacts | null> | undefined;
    const loadFacts = (): Promise<EventFacts | null> =>
      (facts ??= this.eventRepository.getEventFacts(id));
    const notFound = (): NotFoundException =>
      new NotFoundException('Event not found');

    let event = await this.eventDetailRepository.getShowableEventById(id);
    if (!event && viewer) {
      const hiddenEvent = await loadFacts();
      if (hiddenEvent?.isHidden && isOrganizerOf(hiddenEvent, viewer.id)) {
        event = await this.eventDetailRepository.getHiddenEventDetail(id);
      }
    }
    if (!event) throw notFound();
    // An event of someone blocked from the viewer does not exist.
    if (viewer) {
      const hidden = await this.blocks.hiddenFor(viewer.id);
      if (hidden.length > 0) {
        const organizerIds = (await loadFacts())?.organizerIds ?? [];
        if (organizerIds.some((organizerId) => hidden.includes(organizerId))) {
          throw notFound();
        }
      }
    }
    if (event.visibility !== 'PUBLIC') {
      const current = await loadFacts();
      if (!current || !(await this.canSee(current, viewer?.id, invite, now))) {
        throw notFound();
      }
    }
    return { event, loadFacts };
  }

  // Null when there is no such event this person may see, also with
  // the invite link they came with.
  async getVisibleEventSeatFacts(
    id: string,
    userId: string,
    invite?: string,
    now: Date = new Date(),
  ): Promise<EventSeatFacts | null> {
    const facts = await this.eventDetailRepository.getShowableEventSeatFacts(
      id,
      userId,
    );
    if (!facts) return null;
    // No request to, nor seat on, an event of someone blocked from them.
    const hidden = await this.blocks.hiddenFor(userId);
    if (
      facts.organizerIds.some((organizerId) => hidden.includes(organizerId))
    ) {
      return null;
    }
    return (await this.canSee(facts, userId, invite, now)) ? facts : null;
  }

  // The events of a group on its page. Everyone who may see the group
  // gets its upcoming public events (visibility matrix); its members also the
  // group-only ones and the past ones. Anyone else gets the public events of a
  // group that lets anyone in, and of the past the public ones and only the
  // number of the group-only ones. A group that decides on requests shows both
  // periods as a number.
  async getGroupEvents(
    groupId: string,
    viewer: Identity | undefined,
    period: GroupEventsPeriod,
    offset: number,
    now = new Date(),
  ): Promise<GroupEventPage> {
    const role = viewer
      ? await this.groupsService.getMemberRole(groupId, viewer.id)
      : null;
    const hiddenOrganizerIds = await this.blocks.hiddenFor(viewer?.id);
    if (!role) {
      // Throws "not found" for a group that has no public page, and for
      // one whose owner is blocked from the viewer.
      const group = await this.groupsService.assertPublicGroup(groupId, viewer);
      if (group.approvalMode === 'APPROVAL') {
        // A group that decides on requests shows what is coming, and what has
        // been, only as a number: the applicant sees there is something to
        // join, not what (ADR-0028).
        return {
          items: [],
          total: 0,
          hiddenCount: await this.eventListRepository.countGroupEvents(
            groupId,
            {
              period,
              visibilities: ['PUBLIC', 'GROUP_ONLY'],
              now,
              hiddenOrganizerIds,
            },
          ),
        };
      }
      if (period === 'past') {
        // The past of a public group: its public events in full, the
        // group-only ones as a count, so the page can blur them.
        const [page, hiddenCount] = await Promise.all([
          this.eventListRepository.getGroupEvents(
            groupId,
            { period, visibilities: ['PUBLIC'], now, hiddenOrganizerIds },
            { limit: GROUP_EVENTS_PAGE_SIZE, offset },
          ),
          this.eventListRepository.countGroupEvents(groupId, {
            period,
            visibilities: ['GROUP_ONLY'],
            now,
            hiddenOrganizerIds,
          }),
        ]);
        return { ...page, hiddenCount };
      }
    }
    return this.eventListRepository.getGroupEvents(
      groupId,
      {
        period,
        visibilities: role ? ['PUBLIC', 'GROUP_ONLY'] : ['PUBLIC'],
        now,
        hiddenOrganizerIds,
      },
      { limit: GROUP_EVENTS_PAGE_SIZE, offset },
    );
  }

  // `canSeeEvent` with the facts it needs: a public event and a working invite
  // link need no lookup; a group-only one asks the group module about
  // membership.
  private async canSee(
    facts: EventFacts,
    userId: string | undefined,
    invite?: string,
    now: Date = new Date(),
  ): Promise<boolean> {
    if (facts.visibility === 'PUBLIC') return true;
    const hasInvite = isInviteValid(facts, invite, now);
    if (!userId || hasInvite) {
      return canSeeEvent(facts.visibility, {
        isGroupMember: false,
        isInvolved: false,
        hasInvite,
      });
    }
    const [role, isInvolved] = await Promise.all([
      facts.groupId
        ? this.groupsService.getMemberRole(facts.groupId, userId)
        : null,
      isOrganizerOf(facts, userId) ||
        this.eventRepository.isInvolvedIn(facts.id, userId),
    ]);
    return canSeeEvent(facts.visibility, {
      isGroupMember: role !== null,
      isInvolved,
      hasInvite,
    });
  }

  // The event for its organizers' own tools (requests, participants,
  // editing, attendance, waitlist). To anyone
  // else it does not exist: the same 404 as a missing event, never a 403, so
  // nobody learns that the event, or what it holds, is there.
  async getOrganizedEvent(
    eventId: string,
    user: Identity,
  ): Promise<EventFacts> {
    const event = await this.eventRepository.getEventFacts(eventId);
    if (!event || !isOrganizerOf(event, user.id)) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }

  // The administration sees every event (visibility matrix: Superadmin).
  async listEventsForAdministration(
    query: AdminListQuery,
  ): Promise<AdminPage<AdminEventListItem>> {
    return this.eventAdministrationRepository.listForAdministration(query);
  }

  async getEventForAdministration(
    id: string,
    now: Date = new Date(),
  ): Promise<AdminEventDetail> {
    const detail =
      await this.eventAdministrationRepository.getAdministrationDetail(id, now);
    if (!detail) throw new NotFoundException('Event not found');
    return detail;
  }

  // ADR-0022: an administrator hides an event (with a reason) or brings
  // it back; the audit log records it with the change. Who expects the event
  // hears about it, unless it is over or was called off.
  async moderateEvent(
    admin: { id: string },
    id: string,
    moderation:
      | { kind: Extract<EventModeration, 'HIDE'>; reason: string }
      | { kind: Extract<EventModeration, 'RESTORE'> },
    now: Date = new Date(),
  ): Promise<AdminEventDetail> {
    const event = await this.getEvent(id);
    const violations = eventModerationViolations(event, moderation.kind);
    if (violations.length > 0) throw moderationViolationsError(violations);
    const changed = await this.eventAdministrationRepository.setHidden(
      id,
      moderation.kind === 'HIDE'
        ? {
            kind: 'HIDE',
            adminId: admin.id,
            reason: moderation.reason.trim(),
            at: now,
          }
        : { kind: 'RESTORE', adminId: admin.id },
    );
    // Another administrator got there first.
    if (!changed) {
      throw moderationViolationsError(
        moderation.kind === 'HIDE'
          ? ['EVENT_ALREADY_HIDDEN']
          : ['EVENT_NOT_HIDDEN'],
      );
    }
    // For the people invited to it, the event does not exist any more.
    if (moderation.kind === 'HIDE') {
      await this.notificationsService.withdrawEventPromotion(changed, {
        isEventGone: true,
      });
    }
    // ADR-0051: the substitutes did not move up while the event was
    // hidden; the seats freed meanwhile are theirs now. The watchers were not
    // told while it was hidden, and are not now: nothing changed in the seats.
    if (moderation.kind === 'RESTORE') {
      await this.fillFreedSpots(id, null, null, now);
    }
    if (moderationConcernsPeople(changed, now)) {
      const audience = await this.eventRepository.getHiddenEventAudience(id);
      if (moderation.kind === 'HIDE') {
        await this.notificationsService.notifyEventHidden({
          event: changed,
          ...audience,
          reason: changed.hiddenReason ?? moderation.reason,
        });
      } else {
        await this.notificationsService.notifyEventRestored({
          event: changed,
          ...audience,
        });
      }
    }
    return this.getEventForAdministration(id);
  }

  // The events of a person, for the user detail in the administration.
  getUserEventsForAdministration(userId: string): Promise<AdminUserEvents> {
    return this.eventAdministrationRepository.getUserEventsForAdministration(
      userId,
    );
  }
}
