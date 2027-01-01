import { InterestedEventState } from '@/modules/event-interest/domain/event-interest';
import { EventListItem } from '@/modules/event/domain/event';
import { ApplicationFacts } from '@/modules/participation-request/domain/participation-request';

// The overview pages like the event list: a page of each of its two lists.
export const MY_EVENTS_DEFAULT_LIMIT = 20;
export const MY_EVENTS_MAX_LIMIT = 50;

// The state a person's application to an event is in, as the overview
// tells it. WITHDRAWN covers both a request cancelled while waiting and a seat
// given up later; the person sees both as "signed off". ADR-0003: PENDING and
// REJECTED come from the request, APPROVED and WITHDRAWN from the seat.
// SUBSTITUTE waits for a seat on a full event (ADR-0051).
export const APPLICATION_STATUSES = [
  'PENDING',
  'APPROVED',
  'SUBSTITUTE',
  'REJECTED',
  'WITHDRAWN',
  'EVENT_CANCELLED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

// One status per event. A cancelled event outranks anything still alive (a
// seat, a waiting request, a request closed by the cancellation); a person who
// had already left or been turned down keeps their own outcome. Null only for a
// person with nothing to show. An approved request without a seat row counts
// as the seat it created (ADR-0003); with a waitlist row, it made a substitute.
export const applicationStatusOf = (
  facts: ApplicationFacts,
): ApplicationStatus | null => {
  const hasPending = facts.requests.includes('PENDING');
  const hasClosed = facts.requests.includes('CLOSED');
  const hasSeat =
    facts.seat === 'APPROVED' ||
    (facts.seat === null && facts.requests.includes('APPROVED'));
  const isSubstitute = facts.seat === 'WAITLISTED';
  if (
    facts.eventStatus === 'CANCELLED' &&
    (hasSeat || isSubstitute || hasPending || hasClosed)
  ) {
    return 'EVENT_CANCELLED';
  }
  if (hasSeat) return 'APPROVED';
  if (isSubstitute) return 'SUBSTITUTE';
  if (hasPending) return 'PENDING';
  // A rejection is final for the event (ADR-0013), so it outranks an earlier
  // seat the person gave up: leave, ask again, be turned down.
  if (facts.requests.includes('REJECTED')) return 'REJECTED';
  if (facts.seat === 'CANCELLED') return 'WITHDRAWN';
  if (facts.requests.includes('WITHDRAWN')) return 'WITHDRAWN';
  // The event is still on: a block closed the request. Signed off is all the
  // person learns, the same as when it cancelled their seat.
  if (hasClosed) return 'WITHDRAWN';
  return null;
};

export type MyApplication = {
  status: ApplicationStatus;
  event: EventListItem;
  // The event was called off. The status says so only to those who were still
  // in; a person who had left or been turned down keeps their own outcome, and
  // without this their row would offer the seats of an event that is not on.
  isEventCancelled: boolean;
  // The event is over and the person may still rate its organizer, so
  // the overview points to the rating page. Only ever about the person asking.
  canRateOrganizer: boolean;
};

// An event the person organizes, with how many participants they may
// still rate now (0 when nobody, or when the rating period is not on). Only
// ever about the person asking.
export type MyHostedEvent = EventListItem & { participantsToRate: number };

export type MyHostedEventPage = { items: MyHostedEvent[]; total: number };

export type MyApplicationPage = {
  items: MyApplication[];
  total: number;
  // Where the next page starts, or null on the last one. A row the overview
  // cannot show is left out of `items` but still passed, so the client cannot
  // count the offset itself.
  nextOffset: number | null;
};

// An event on the person's "Zajímá mě" list, with where it stands, so
// the list can put what is over or called off apart; whether they watch
// it for a free seat, and whether they may start to now (full, and nothing
// else keeps them from asking to join).
// `applicationStatus`: where the person's own application to it stands, the
// same status as under "Přihlášky"; null when they never applied. Saving and
// applying are apart (ADR-0030), so a saved event stays on the list once they
// go, and the row says so.
export type MyInterestedEvent = EventListItem & {
  state: InterestedEventState;
  watchesFreeSpot: boolean;
  canWatchFreeSpot: boolean;
  applicationStatus: ApplicationStatus | null;
};

export type MyInterestedEventPage = {
  items: MyInterestedEvent[];
  total: number;
};

// ADR-0057: what the person has that would count to the limits without
// premium (ADR-0055), beside those limits. A member is over them without ever
// meeting them; the overview says so. Only ever about the person asking.
export type LimitUse = { count: number; freeLimit: number };

export type FreeLimitsUse = { events: LimitUse; watching: LimitUse };
