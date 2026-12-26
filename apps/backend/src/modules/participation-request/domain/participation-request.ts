import { EventStatus } from '@/modules/event/domain/event';
import {
  EventFacts,
  EventSeatFacts,
  isOrganizerOf,
} from '@/modules/event/domain/event';
import { runByBlocked } from '@/modules/user-block/domain/user-block';

// Same limits as the columns `participation_request.message` and
// `participation_request.decisionMessage`.
export const PARTICIPATION_REQUEST_MESSAGE_MAX_LENGTH = 500;
export const PARTICIPATION_REQUEST_DECISION_MESSAGE_MAX_LENGTH = 500;

// ADR-0017: the participant's required words to the organizers when
// cancelling a seat. Same limits as the column and CHECK constraints of
// `participation.cancellationMessage`.
export const PARTICIPATION_CANCELLATION_MESSAGE_MIN_LENGTH = 10;
export const PARTICIPATION_CANCELLATION_MESSAGE_MAX_LENGTH = 500;

// The organizer's list of waiting requests pages like the event list.
export const PENDING_REQUESTS_DEFAULT_LIMIT = 20;
export const PENDING_REQUESTS_MAX_LIMIT = 50;

// ADR-0003, ADR-0008. PENDING waits for the organizer; APPROVED holds
// a seat, approved by the organizer or at once on an event with automatic
// approval; WITHDRAWN was cancelled by the applicant; CLOSED ended
// without a decision because the event was cancelled.
export type RequestStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'CLOSED';

// The person's own seat on an event (ADR-0003). Only the two states a seat
// reached through a request can be in today; the rest come with their features.
export type SeatStatus = 'APPROVED' | 'CANCELLED';

export type ParticipationRequest = {
  id: string;
  eventId: string;
  userId: string;
  status: RequestStatus;
  message: string | null;
  requestedAt: Date;
  // When it stopped being PENDING, by anyone's hand.
  decidedAt: Date | null;
  // The organizer's optional words with an approval or a rejection
  // (ADR-0019). The applicant sees them on the event, and in the notification.
  decisionMessage: string | null;
};

// What the organizer sees of the person asking: no birth year,
// gender, contact or place. The request form shows the applicant exactly this.
export type ApplicantProfile = {
  name: string;
  image: string | null;
  bio: string | null;
  hasVerifiedEmail: boolean;
};

// A person holding an approved seat, as the organizer's list shows it.

export type PendingRequest = ParticipationRequest & {
  applicant: ApplicantProfile;
};

export type PendingRequestPage = { items: PendingRequest[]; total: number };

// The requests that ended without a seat, under the waiting ones on
// the organizer's requests tab. WITHDRAWN are the people who took their
// request back and asked no more. An approved request is no request to show:
// its person is on the participants tab. CLOSED stays out: it only follows a
// cancelled event.
export const DECIDED_STATUSES = ['REJECTED', 'WITHDRAWN'] as const;
export type DecidedStatus = (typeof DECIDED_STATUSES)[number];

export type DecidedRequest = {
  id: string;
  status: DecidedStatus;
  // The applicant, for the link to their profile.
  userId: string;
  message: string | null;
  // When the person was rejected or withdrew.
  changedAt: Date;
  applicant: ApplicantProfile;
};

export type DecidedRequestPage = { items: DecidedRequest[]; total: number };

// The organizer's participants tab, about seats only
// (ADR-0003). APPROVED is everyone with a seat, through a request or added
// without one; CANCELLED the people who gave theirs back.
export const PARTICIPANT_STATUSES = ['APPROVED', 'CANCELLED'] as const;

export type Participant = {
  // The seat.
  id: string;
  status: SeatStatus;
  // Whose seat it is, so the organizer can open their profile (visibility
  // matrix: the organizer sees the names and profiles of the participants).
  userId: string;
  // APPROVED: the message of the request that led to the seat, if any.
  // CANCELLED: the participant's words when cancelling (ADR-0017).
  message: string | null;
  // When the person got the seat, or gave it back.
  changedAt: Date;
  // CANCELLED only: they have asked to join again since.
  asksAgain: boolean;
  person: ApplicantProfile;
  // ADR-0051: whether they came; null until an organizer says.
  attended: boolean | null;
  // ADR-0041: whether the person has premium, for the badge by their
  // avatar. Filled in by the service; the repository does not know it.
  isPremium: boolean;
};

export type ParticipantPage = { items: Participant[]; total: number };

/** A participant as the database has them, before premium is known. */
export type ParticipantRecord = Omit<Participant, 'isPremium'>;

export type ParticipantRecordPage = {
  items: ParticipantRecord[];
  total: number;
};

// Why a person cannot ask to join an event now. The client shows the same
// reasons before sending; the server is the one that counts.
export type JoinRuleViolation =
  | 'EVENT_CANCELLED'
  | 'EVENT_NOT_HELD'
  | 'EVENT_FINISHED'
  | 'EVENT_STARTED'
  | 'EVENT_FULL'
  | 'IS_ORGANIZER'
  | 'HAS_SEAT'
  | 'ALREADY_REQUESTED'
  | 'REJECTED_BEFORE'
  // ADR-0031: the applicant blocked one of the organizers, who would
  // never see the request.
  | 'BLOCKED_ORGANIZER';

export type EventStateViolation =
  'EVENT_CANCELLED' | 'EVENT_NOT_HELD' | 'EVENT_FINISHED' | 'EVENT_STARTED';

// Why the organizer cannot decide a request now. APPLICANT_HAS_SEAT
// shows only once the seat is taken, so the repository reports it.
export type DecisionRuleViolation =
  | EventStateViolation
  | 'EVENT_HIDDEN'
  | 'EVENT_FULL'
  | 'NOT_PENDING'
  | 'APPLICANT_HAS_SEAT';

export type Decision = 'APPROVE' | 'REJECT';

export type CancelRuleViolation = EventStateViolation | 'NO_SEAT';

// The states the event detail tells apart, decided the same way. Null while
// the event is still ahead.
export const eventStateViolation = (
  event: Pick<EventFacts, 'status' | 'startAt' | 'endAt'>,
  now: Date,
): EventStateViolation | null => {
  if (event.status === 'CANCELLED') return 'EVENT_CANCELLED';
  if (event.status === 'NOT_HELD') return 'EVENT_NOT_HELD';
  if (event.status !== 'PUBLISHED' || event.endAt.getTime() < now.getTime()) {
    return 'EVENT_FINISHED';
  }
  if (event.startAt.getTime() <= now.getTime()) return 'EVENT_STARTED';
  return null;
};

// The request a person sees on an event: the latest one waiting or decided.
// Withdrawn and closed requests are history and leave the person free to ask
// again. So does a seat they cancelled: the approved request stays,
// and a new one asked after it is the current one (ADR-0017).
const CURRENT_REQUEST_STATUSES: readonly RequestStatus[] = [
  'PENDING',
  'APPROVED',
  'REJECTED',
];

export const currentRequestOf = (
  requests: ParticipationRequest[],
): ParticipationRequest | null =>
  requests
    .filter((request) => CURRENT_REQUEST_STATUSES.includes(request.status))
    .sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime())[0] ??
  null;

// Who may ask to join, given the event and the applicant's own
// requests on it. A pending request takes no seat, so a full event refuses new
// requests but keeps the ones already waiting. A rejection is final for the
// event (ADR-0013).
export const joinRuleViolations = (
  event: EventSeatFacts,
  applicantId: string,
  requests: Pick<ParticipationRequest, 'status'>[],
  now: Date,
  // The people the applicant blocked.
  blockedIds: string[] = [],
): JoinRuleViolation[] => {
  const violations: JoinRuleViolation[] = [];
  const state = eventStateViolation(event, now);
  if (state) {
    violations.push(state);
  }
  if (isOrganizerOf(event, applicantId)) {
    violations.push('IS_ORGANIZER');
  }
  if (event.hasSeat) {
    violations.push('HAS_SEAT');
  }
  if (requests.some((request) => request.status === 'PENDING')) {
    violations.push('ALREADY_REQUESTED');
  }
  if (requests.some((request) => request.status === 'REJECTED')) {
    violations.push('REJECTED_BEFORE');
  }
  if (event.freeSpots <= 0) {
    violations.push('EVENT_FULL');
  }
  if (runByBlocked(event.organizerIds, blockedIds)) {
    violations.push('BLOCKED_ORGANIZER');
  }
  return violations;
};

// ADR-0013: how long after withdrawing a request a new one on the same
// event goes without an e-mail to the organizers. Asking, withdrawing and
// asking again would otherwise e-mail every organizer each round, from the
// shared daily budget of e-mails (ADR-0018).
export const REQUEST_AGAIN_QUIET_HOURS = 6;
const REQUEST_AGAIN_QUIET_MS = REQUEST_AGAIN_QUIET_HOURS * 60 * 60 * 1000;

// Whether a new request e-mails the organizers, given the applicant's
// earlier requests on the event. Not within the quiet hours of a withdrawal:
// the organizers were e-mailed about the request withdrawn. The bell tells
// them either way.
export const emailsOrganizersOfNewRequest = (
  requests: Pick<ParticipationRequest, 'status' | 'decidedAt'>[],
  now: Date,
): boolean =>
  !requests.some(
    (request) =>
      request.status === 'WITHDRAWN' &&
      request.decidedAt !== null &&
      now.getTime() - request.decidedAt.getTime() < REQUEST_AGAIN_QUIET_MS,
  );

// Whether the organizer may decide the request now. Requests are
// decided until the event starts, the boundary of asking too. Approval takes a
// seat, so a full event can only reject.
export const decisionRuleViolations = (
  event: Pick<
    EventFacts,
    'status' | 'startAt' | 'endAt' | 'freeSpots' | 'isHidden'
  >,
  request: Pick<ParticipationRequest, 'status'>,
  decision: Decision,
  now: Date,
): DecisionRuleViolation[] => {
  const violations: DecisionRuleViolation[] = [];
  // ADR-0022: requests to an event an administrator hid wait until it
  // is back.
  if (event.isHidden) {
    violations.push('EVENT_HIDDEN');
  }
  const state = eventStateViolation(event, now);
  if (state) {
    violations.push(state);
  }
  if (request.status !== 'PENDING') {
    violations.push('NOT_PENDING');
  }
  if (decision === 'APPROVE' && event.freeSpots <= 0) {
    violations.push('EVENT_FULL');
  }
  return violations;
};

// A participant may cancel their seat any time before the event
// starts, with no penalty in the MVP (no custom deadlines yet).
export const cancelRuleViolations = (
  event: Pick<EventSeatFacts, 'status' | 'startAt' | 'endAt' | 'hasSeat'>,
  now: Date,
): CancelRuleViolation[] => {
  const violations: CancelRuleViolation[] = [];
  const state = eventStateViolation(event, now);
  if (state) {
    violations.push(state);
  }
  if (!event.hasSeat) {
    violations.push('NO_SEAT');
  }
  return violations;
};

// What the overview of a person's applications reads of one event and
// the person's own rows on it. The seat is null without a roster row; only the
// two seat states that tell a story matter here.
export type ApplicationFacts = {
  eventStatus: 'PUBLISHED' | 'CANCELLED';
  seat: 'APPROVED' | 'CANCELLED' | null;
  requests: RequestStatus[];
};

export type EventApplicationFacts = ApplicationFacts & { eventId: string };

export type ApplicationFactsPage = {
  items: EventApplicationFacts[];
  total: number;
};

// ADR-0051: why the organizers cannot mark who came.
export const ATTENDANCE_RULE_VIOLATIONS = [
  'EVENT_NOT_PUBLISHED',
  'EVENT_CANCELLED',
  'EVENT_NOT_HELD',
  'EVENT_NOT_STARTED',
  'EVENT_HIDDEN',
] as const;
export type AttendanceRuleViolation =
  (typeof ATTENDANCE_RULE_VIOLATIONS)[number];

/** Attendance is marked from the start on, with no end. */
export const attendanceViolations = (
  event: { status: EventStatus; startAt: Date; isHidden: boolean },
  now: Date,
): AttendanceRuleViolation[] => {
  // As with requests: nothing is run while an administrator hides the event.
  if (event.isHidden) return ['EVENT_HIDDEN'];
  if (event.status === 'DRAFT') return ['EVENT_NOT_PUBLISHED'];
  if (event.status === 'CANCELLED') return ['EVENT_CANCELLED'];
  if (event.status === 'NOT_HELD') return ['EVENT_NOT_HELD'];
  return event.startAt.getTime() > now.getTime() ? ['EVENT_NOT_STARTED'] : [];
};
