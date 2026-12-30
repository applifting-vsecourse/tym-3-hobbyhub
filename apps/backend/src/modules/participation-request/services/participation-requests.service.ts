import {
  EventFacts,
  EventFilter,
  EventSeatFacts,
  Page,
} from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  ApplicantProfile,
  ApplicationFactsPage,
  AttendanceRuleViolation,
  attendanceViolations,
  CancelRuleViolation,
  cancelRuleViolations,
  currentRequestOf,
  DecidedRequestPage,
  DecidedStatus,
  DecisionRuleViolation,
  decisionRuleViolations,
  emailsOrganizersOfNewRequest,
  EventApplicationFacts,
  joinOutcomeOf,
  JoinResult,
  JoinRuleViolation,
  joinRuleViolations,
  leaveSubstitutesRuleViolations,
  LeaveSubstitutesViolation,
  ParticipantPage,
  ParticipationRequest,
  PendingRequestPage,
  reorderSubstitutesRuleViolations,
  ReorderSubstitutesViolation,
  SeatStatus,
} from '@/modules/participation-request/domain/participation-request';
import { ParticipationRequestRepository } from '@/modules/participation-request/repositories/participation-request.repository';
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

type Violation =
  | JoinRuleViolation
  | DecisionRuleViolation
  | CancelRuleViolation
  | AttendanceRuleViolation
  | LeaveSubstitutesViolation
  | ReorderSubstitutesViolation;

const VIOLATION_MESSAGES: Record<Violation, string> = {
  EVENT_CANCELLED: 'The event was cancelled',
  EVENT_NOT_HELD: 'The event did not take place',
  EVENT_FINISHED: 'The event is over',
  EVENT_STARTED: 'The event has already started',
  EVENT_FULL: 'The event is full',
  SUBSTITUTES_FULL: 'The event is full and so is its list of substitutes',
  EVENT_HIDDEN: 'The event was hidden by an administrator',
  IS_ORGANIZER: 'The organizer cannot ask to join their own event',
  HAS_SEAT: 'You already have a seat at this event',
  IS_SUBSTITUTE: 'You already wait as a substitute at this event',
  NOT_SUBSTITUTE: 'No such substitute at this event',
  ALREADY_REQUESTED: 'You have already asked to join this event',
  REJECTED_BEFORE: 'Your request to join this event was rejected',
  BLOCKED_ORGANIZER: 'You blocked an organizer of this event',
  NOT_PENDING: 'The request no longer waits for a decision',
  APPLICANT_HAS_SEAT: 'The applicant already has a seat at this event',
  NO_SEAT: 'You have no seat at this event to cancel',
  EVENT_NOT_PUBLISHED: 'The event is a draft',
  EVENT_NOT_STARTED: 'Attendance is marked once the event starts',
};

// Event messages plus the codes, so the client can say why in its language.
const violationsError = (violations: Violation[]): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
  });

// What the signed-in person sees in the seat panel of an event.
export type MyRequestState = {
  request: ParticipationRequest | null;
  // Empty when they may ask to join now.
  violations: JoinRuleViolation[];
  // Their seat, if they ever had one: an approved request with a CANCELLED
  // seat is a person who cancelled it (ADR-0017).
  seat: SeatStatus | null;
  // Empty when they may cancel their seat now.
  cancelViolations: CancelRuleViolation[];
  // ADR-0056: what the organizers marked on their own seat.
  attended: boolean | null;
  // ADR-0051: asking now makes them a substitute, the event being full.
  joinsAsSubstitute: boolean;
  // Their place among the substitutes, from 1, while they are one.
  substitutePosition: number | null;
  // Empty when they may leave the substitutes now.
  leaveViolations: LeaveSubstitutesViolation[];
  // What the organizer sees of them, so the request form can show it.
  applicant: ApplicantProfile;
};

@Injectable()
export class ParticipationRequestsService {
  constructor(
    private readonly repository: ParticipationRequestRepository,
    private readonly eventsService: EventsService,
    private readonly notificationsService: NotificationsService,
    private readonly blocks: UserBlockVisibility,
    private readonly premium: PremiumStatus,
  ) {}

  // A page of the person's own applications, the ones still on
  // first; the overview turns them into one status per event. The caller has
  // checked the filter.
  // Without the events of people blocked from them.
  async getMyApplicationFacts(
    user: Identity,
    page: Page,
    filter: EventFilter,
    now: Date = new Date(),
  ): Promise<ApplicationFactsPage> {
    return this.repository.getApplicationFacts(user.id, now, page, {
      ...filter,
      hiddenOrganizerIds: await this.blocks.hiddenFor(user.id),
    });
  }

  // The same facts for the given events, for the "Zajímá mě" list, which
  // shows the person's own status next to a saved event. The caller has
  // decided which events the person may see.
  async getMyApplicationFactsOf(
    user: Identity,
    eventIds: readonly string[],
  ): Promise<EventApplicationFacts[]> {
    return this.repository.getApplicationFactsOf(user.id, eventIds);
  }

  async getMyRequestState(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
    invite?: string,
  ): Promise<MyRequestState> {
    const event = await this.getEvent(eventId, user, invite);
    const [
      requests,
      seat,
      applicant,
      blockedIds,
      substitutePosition,
      attended,
    ] = await Promise.all([
      this.repository.getRequestsOf(eventId, user.id),
      this.repository.getSeatStatus(eventId, user.id),
      this.repository.getApplicantProfile(user.id),
      this.blocks.blockedBy(user.id),
      event.isSubstitute
        ? this.repository.getSubstitutePosition(eventId, user.id)
        : Promise.resolve(null),
      this.repository.getAttendance(eventId, user.id),
    ]);
    return {
      request: currentRequestOf(requests),
      violations: joinRuleViolations(event, user.id, requests, now, blockedIds),
      seat,
      attended,
      cancelViolations: cancelRuleViolations(event, now),
      joinsAsSubstitute: joinOutcomeOf(event) === 'SUBSTITUTE',
      substitutePosition,
      leaveViolations: leaveSubstitutesRuleViolations(event, now),
      applicant,
    };
  }

  // With manual approval a new request waits for the organizer;
  // with automatic approval it is approved at once and takes the seat, or
  // on a full event a place among the substitutes (ADR-0051). To a private
  // event only with its invite link.
  async requestToJoin(
    user: Identity,
    eventId: string,
    message?: string,
    now: Date = new Date(),
    invite?: string,
  ): Promise<JoinResult> {
    const event = await this.getEvent(eventId, user, invite);
    // Asking to join deliberately needs no verified e-mail, to
    // keep the friction for participants low; the organizer sees the status.
    const [requests, blockedIds] = await Promise.all([
      this.repository.getRequestsOf(eventId, user.id),
      this.blocks.blockedBy(user.id),
    ]);
    const violations = joinRuleViolations(
      event,
      user.id,
      requests,
      now,
      blockedIds,
    );
    if (violations.length > 0) throw violationsError(violations);

    // The applicant comes from the session, never from the request body.
    if (event.approvalMode === 'AUTOMATIC') {
      const approved = await this.repository.createApproved({
        eventId,
        userId: user.id,
        message,
        at: now,
      });
      if (typeof approved === 'string') throw violationsError([approved]);
      // ADR-0051: like a seat taken at once, a new substitute is no
      // decision for the organizers, so they are not told.
      await this.fillLeftoverSpots(event, now);
      return {
        request: approved.request,
        isSubstitute: approved.joined === 'SUBSTITUTE',
      };
    }
    const request = await this.repository.createPending({
      eventId,
      userId: user.id,
      message,
      at: now,
    });
    if (typeof request === 'string') throw violationsError([request]);
    if (!request) throw violationsError(['ALREADY_REQUESTED']);
    // The organizers have a decision to make (ADR-0015). A seat taken
    // at once (automatic approval) is no request to decide, so it is not one.
    // Asked again right after withdrawing, without another e-mail.
    await this.notificationsService.notifyNewParticipationRequest({
      event,
      applicant: user,
      withEmail: emailsOrganizersOfNewRequest(requests, now),
    });
    return { request, isSubstitute: false };
  }

  // Needs no look at the event: a pending request can be taken back even once
  // the event stops being public.
  async withdrawMyRequest(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const withdrawn = await this.repository.withdrawPending(
      eventId,
      user.id,
      now,
    );
    if (!withdrawn)
      throw new NotFoundException('No pending request to withdraw');
  }

  // The participant gives their seat back any time before the start,
  // and tells the organizers why. The seat goes to the first substitute
  // (ADR-0051), or to anyone who asks next.
  async cancelMySeat(
    user: Identity,
    eventId: string,
    message: string,
    now: Date = new Date(),
  ): Promise<void> {
    const event = await this.getEvent(eventId, user);
    const violations = cancelRuleViolations(event, now);
    if (violations.length > 0) throw violationsError(violations);

    // Who cancels comes from the session, never from the request body.
    const result = await this.repository.cancelSeat({
      eventId,
      userId: user.id,
      message,
      at: now,
    });
    if (typeof result === 'string') throw violationsError([result]);
    await this.notificationsService.notifyParticipantCancelled({
      event,
      participant: user,
      message,
    });
    await this.eventsService.fillFreedSpots(eventId, result, user, now);
  }

  // ADR-0051: a substitute leaves any time before the start, telling
  // nobody: no seat was freed.
  async leaveSubstitutes(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<void> {
    const event = await this.getEvent(eventId, user);
    const violations = leaveSubstitutesRuleViolations(event, now);
    if (violations.length > 0) throw violationsError(violations);
    // Who leaves comes from the session, never from the request body.
    const refusal = await this.repository.leaveSubstitutes({
      eventId,
      userId: user.id,
      at: now,
    });
    if (refusal) throw violationsError([refusal]);
  }

  // ADR-0051: any organizer moves a substitute to another place. Nobody
  // is told.
  async moveSubstitute(
    user: Identity,
    eventId: string,
    substituteId: string,
    position: number,
    now: Date = new Date(),
  ): Promise<void> {
    const event = await this.eventsService.getOrganizedEvent(eventId, user);
    const violations = reorderSubstitutesRuleViolations(event, now);
    if (violations.length > 0) throw violationsError(violations);
    const refusal = await this.repository.moveSubstitute({
      eventId,
      substituteId,
      position,
      at: now,
    });
    if (refusal === 'NOT_SUBSTITUTE') {
      throw apiError(HttpStatus.NOT_FOUND, [refusal], {
        messages: VIOLATION_MESSAGES,
      });
    }
    if (refusal) throw violationsError([refusal]);
  }

  // The requests waiting on the event, for its organizers.
  async getPendingRequests(
    user: Identity,
    eventId: string,
    page: Page,
  ): Promise<PendingRequestPage> {
    await this.eventsService.getOrganizedEvent(eventId, user);
    return this.repository.getPendingRequests(
      eventId,
      page,
      await this.blocks.hiddenFor(user.id),
    );
  }

  // Who has a seat, who waits as a substitute and who gave theirs back, for
  // the event's organizers.
  async getParticipants(
    user: Identity,
    eventId: string,
    status: SeatStatus,
    page: Page,
  ): Promise<ParticipantPage> {
    await this.eventsService.getOrganizedEvent(eventId, user);
    const { items, total } = await this.repository.getParticipants(
      eventId,
      status,
      page,
      await this.blocks.hiddenFor(user.id),
    );
    // ADR-0041: the premium badge by each avatar, in one query.
    const premium = await this.premium.premiumAmong(
      items.map((item) => item.userId),
    );
    return {
      items: items.map((item) => ({
        ...item,
        isPremium: premium.has(item.userId),
      })),
      total,
    };
  }

  // ADR-0056: an organizer, co-organizers included, says who came.
  async setAttendance(
    user: Identity,
    eventId: string,
    participationId: string,
    attended: boolean | null,
    now: Date = new Date(),
  ): Promise<void> {
    const event = await this.eventsService.getManagedEvent(user, eventId);
    const violations = attendanceViolations(event, now);
    if (violations.length > 0) throw violationsError(violations);
    const isMarked = await this.repository.setAttendance(
      eventId,
      participationId,
      attended,
      await this.blocks.hiddenFor(user.id),
    );
    if (!isMarked) throw new NotFoundException('Participant not found');
  }

  // The rejected and withdrawn requests, for the event's organizers.
  async getDecidedRequests(
    user: Identity,
    eventId: string,
    status: DecidedStatus,
    page: Page,
  ): Promise<DecidedRequestPage> {
    await this.eventsService.getOrganizedEvent(eventId, user);
    return this.repository.getDecidedRequests(
      eventId,
      status,
      page,
      await this.blocks.hiddenFor(user.id),
    );
  }

  // Approval takes a seat, or on a full event a place among the
  // substitutes (ADR-0051), so the repository checks the seats again under a
  // lock: the read here cannot see another organizer approving at the same
  // moment. The message goes to the applicant.
  async approveRequest(
    user: Identity,
    eventId: string,
    requestId: string,
    message?: string,
    now: Date = new Date(),
  ): Promise<ParticipationRequest> {
    const { event, request } = await this.getDecidable(
      user,
      eventId,
      requestId,
    );
    const violations = decisionRuleViolations(event, request, 'APPROVE', now);
    if (violations.length > 0) throw violationsError(violations);

    const approved = await this.repository.approvePending({
      eventId,
      requestId,
      message,
      decidedById: user.id,
      at: now,
    });
    if (typeof approved === 'string') throw violationsError([approved]);
    await this.notificationsService.notifyParticipationRequestDecided({
      event,
      request: approved.request,
      decision: 'APPROVED',
      decidedBy: user,
      asSubstitute: approved.joined === 'SUBSTITUTE',
    });
    await this.fillLeftoverSpots(event, now);
    return approved.request;
  }

  // Final for the event (ADR-0013); the message goes to the applicant.
  async rejectRequest(
    user: Identity,
    eventId: string,
    requestId: string,
    message?: string,
    now: Date = new Date(),
  ): Promise<ParticipationRequest> {
    const { event, request } = await this.getDecidable(
      user,
      eventId,
      requestId,
    );
    const violations = decisionRuleViolations(event, request, 'REJECT', now);
    if (violations.length > 0) throw violationsError(violations);

    const rejected = await this.repository.rejectPending({
      eventId,
      requestId,
      message,
      decidedById: user.id,
      at: now,
    });
    if (!rejected) throw violationsError(['NOT_PENDING']);
    await this.notificationsService.notifyParticipationRequestDecided({
      event,
      request: rejected,
      decision: 'REJECTED',
      decidedBy: user,
    });
    return rejected;
  }

  // ADR-0051: substitutes waiting next to free seats missed their turn (moving
  // them up never throws, so it can fail unseen). Whoever joins next sets it
  // right, or the seats would stay empty until another one frees up.
  private async fillLeftoverSpots(
    event: Pick<EventFacts, 'id' | 'freeSpots' | 'substituteCount'>,
    now: Date,
  ): Promise<void> {
    if (event.freeSpots <= 0 || event.substituteCount === 0) return;
    await this.eventsService.fillFreedSpots(event.id, null, null, now);
  }

  private async getDecidable(
    user: Identity,
    eventId: string,
    requestId: string,
  ): Promise<{ event: EventFacts; request: ParticipationRequest }> {
    // The event module decides who organizes it, and answers 404 to the rest.
    const event = await this.eventsService.getOrganizedEvent(eventId, user);
    const request = await this.repository.getRequest(eventId, requestId);
    if (!request) throw new NotFoundException('Request not found');
    return { event, request };
  }

  private async getEvent(
    eventId: string,
    user: Identity,
    invite?: string,
  ): Promise<EventSeatFacts> {
    const event = await this.eventsService.getVisibleEventSeatFacts(
      eventId,
      user.id,
      invite,
    );
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  // ADR-0022: called by the administration once two people are blocked
  // from each other. Nobody involved is told: the block must not show. Those
  // watching a full event where a seat went hear only that a seat is free,
  // which does not say why, and nobody is named.
  async detachBlockedPair(
    a: string,
    b: string,
    now: Date = new Date(),
  ): Promise<void> {
    const changes = await this.repository.detachBlockedPair(a, b, now);
    for (const { eventId, ...change } of changes) {
      await this.eventsService.fillFreedSpots(eventId, change, null, now);
    }
  }

  // Why the person may not ask to join the event now, as on the detail, and
  // whether it is full (a seat would go to a substitute first, ADR-0051);
  // the "Zajímá mě" list lets them watch a full event when nothing else
  // stops them. Null for an event they may not see.
  async getJoinViolations(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<{ violations: JoinRuleViolation[]; isFull: boolean } | null> {
    const event = await this.eventsService.getVisibleEventSeatFacts(
      eventId,
      user.id,
    );
    if (!event) return null;
    const requests = await this.repository.getRequestsOf(eventId, user.id);
    return {
      violations: joinRuleViolations(event, user.id, requests, now),
      isFull: joinOutcomeOf(event) !== 'SEAT',
    };
  }
}
