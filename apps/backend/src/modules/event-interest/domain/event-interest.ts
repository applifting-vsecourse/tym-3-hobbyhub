import {
  EventFacts,
  EventStatus,
  isOrganizerOf,
} from '@/modules/event/domain/event';
import { JoinRuleViolation } from '@/modules/participation-request/domain/participation-request';

// ADR-0030: the "Zajímá mě" list. A person saves an event to come back
// to it later; the row is theirs alone. Saving reserves nothing and is not a
// request to join.

// Why an event cannot be saved now. Removing is never refused.
export const INTEREST_RULE_VIOLATIONS = [
  'EVENT_CANCELLED',
  'EVENT_NOT_HELD',
  'EVENT_FINISHED',
  'EVENT_STARTED',
  'IS_ORGANIZER',
  // ADR-0035: the app does not remember who opened an invite link.
  'EVENT_PRIVATE',
] as const;
export type InterestRuleViolation = (typeof INTEREST_RULE_VIOLATIONS)[number];

// Only a published event that has not started, and never one's own: the
// organizers have it under "Pořádám", and an event that started or is over is
// no longer worth coming back to. Whether the person may see the event at all
// is the service's to decide (the same 404 as the detail).
export const interestRuleViolations = (
  event: Pick<
    EventFacts,
    'status' | 'visibility' | 'startAt' | 'endAt' | 'organizerIds'
  >,
  userId: string,
  now: Date,
): InterestRuleViolation[] => {
  const violations: InterestRuleViolation[] = [];
  if (event.status === 'CANCELLED') {
    violations.push('EVENT_CANCELLED');
  } else if (event.status === 'NOT_HELD') {
    violations.push('EVENT_NOT_HELD');
  } else if (
    event.status !== 'PUBLISHED' ||
    event.endAt.getTime() < now.getTime()
  ) {
    violations.push('EVENT_FINISHED');
  } else if (event.startAt.getTime() <= now.getTime()) {
    violations.push('EVENT_STARTED');
  }
  if (isOrganizerOf(event, userId)) {
    violations.push('IS_ORGANIZER');
  }
  if (event.visibility === 'PRIVATE') {
    violations.push('EVENT_PRIVATE');
  }
  return violations;
};

// Why the person may not start watching the event for a free seat now.
// EVENT_NOT_FULL: there is a seat to take, so nothing to watch for. The rest
// are the reasons they could not ask to join even once a seat frees up.
export const WATCH_RULE_VIOLATIONS = [
  'EVENT_NOT_FULL',
  'EVENT_CANCELLED',
  'EVENT_NOT_HELD',
  'EVENT_FINISHED',
  'EVENT_STARTED',
  'IS_ORGANIZER',
  'HAS_SEAT',
  // ADR-0051: a substitute gets the next free seat without asking.
  'IS_SUBSTITUTE',
  'ALREADY_REQUESTED',
  'REJECTED_BEFORE',
  // The person blocked an organizer, who would never see the request.
  'BLOCKED_ORGANIZER',
  // A private event is never saved, so never watched either.
  'EVENT_PRIVATE',
] as const satisfies readonly (
  Exclude<JoinRuleViolation, FullViolation> | 'EVENT_NOT_FULL' | 'EVENT_PRIVATE'
)[];
export type WatchRuleViolation = (typeof WATCH_RULE_VIOLATIONS)[number];

// The reasons of joining that only say the event is full.
type FullViolation = 'EVENT_FULL' | 'SUBSTITUTES_FULL';

// Watching is for an event that the person would join now if only it
// were not full: allowed on a full event when nothing but being full stops
// them in the rules of joining (`joinRuleViolations`). ADR-0051: also
// when they could join as a substitute instead; becoming one is their
// choice. Stopping is never refused.
export const watchRuleViolations = (
  joinViolations: readonly JoinRuleViolation[],
  isFull: boolean,
): WatchRuleViolation[] => {
  const others = joinViolations.filter(
    (violation): violation is Exclude<JoinRuleViolation, FullViolation> =>
      violation !== 'EVENT_FULL' && violation !== 'SUBSTITUTES_FULL',
  );
  if (others.length > 0) return others;
  return isFull ? [] : ['EVENT_NOT_FULL'];
};

// What the detail asks about the signed-in person: whether the event is on
// their list, and why saving it is refused now (empty when it is allowed);
// whether they watch it for a free seat, and why starting to is refused
// now (empty when it is allowed).
export type EventInterestState = {
  isSaved: boolean;
  violations: InterestRuleViolation[];
  isWatching: boolean;
  watchViolations: WatchRuleViolation[];
  // A seat freed up and the person, with premium, knows before the others:
  // when those hear. Null without a head start.
  headStartUntil: Date | null;
};

// The row as the person's own state: saved, and maybe watched.
export type EventInterestRow = { isSaved: boolean; isWatching: boolean };

// Where an event on the list stands. UPCOMING: still on (it may have started
// but not ended), so it may still be joined or at least attended. Everything
// else goes below, in "Proběhlé a zrušené": CANCELLED when called off, PAST
// when over (an event that was not held counts as over: it is gone either way).
export const INTERESTED_EVENT_STATES = [
  'UPCOMING',
  'PAST',
  'CANCELLED',
] as const;
export type InterestedEventState = (typeof INTERESTED_EVENT_STATES)[number];

export const interestedEventStateOf = (
  event: { status: EventStatus; endAt: Date },
  now: Date,
): InterestedEventState => {
  if (event.status === 'CANCELLED') return 'CANCELLED';
  if (event.status === 'PUBLISHED' && event.endAt.getTime() >= now.getTime()) {
    return 'UPCOMING';
  }
  return 'PAST';
};

// One page of the list as the repository finds it: which events, in order,
// with the status the state above needs and whether the person watches the
// event for a free seat. Only events the person may still see are on
// it, and `total` counts only those.
export type EventInterestPage = {
  items: { eventId: string; status: EventStatus; watchesFreeSpot: boolean }[];
  total: number;
};
