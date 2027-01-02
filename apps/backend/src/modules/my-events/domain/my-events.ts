import { EventFilter, EventListItem } from '@/modules/event/domain/event';
import { isToppable } from '@/modules/event/domain/event-topping';
import { ApplicationFacts } from '@/modules/participation-request/domain/participation-request';

// Every list of the overview pages like the event list.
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

// Ahead: what the person goes to, waits for or organizes and is not over yet.
// Past: everything else they ever signed up for or organized.
export type MyEventsPeriod = 'ahead' | 'past';

// The side the person is on. Who organizes an event and has a seat on it too
// is its host: it is listed once.
export const MY_EVENT_ROLES = ['HOST', 'GUEST'] as const;
export type MyEventRole = (typeof MY_EVENT_ROLES)[number];

// The history narrows by the filter of the event list, by the side the person
// was on, and to their own private events, so one whose invite link got lost
// is easy to find again.
export type MyHistoryFilter = EventFilter & {
  role?: MyEventRole;
  onlyPrivate?: boolean;
};

// A row as the repository finds it; the service adds the card and the rest.
export type MyEventRow = {
  eventId: string;
  isHost: boolean;
  isCancelled: boolean;
};

export type MyEventRowPage = { items: MyEventRow[]; total: number };

// `nextOffset`: where the next page starts, or null on the last one. A row the
// overview cannot show is left out of `items` but still passed, so the client
// cannot count the offset itself.
export type MyEventsPage<T> = {
  items: T[];
  total: number;
  nextOffset: number | null;
};

// Where the person stands on an event that is ahead.
export const UPCOMING_STATUSES = [
  'HOST',
  'APPROVED',
  'SUBSTITUTE',
  'PENDING',
] as const;
export type UpcomingStatus = (typeof UPCOMING_STATUSES)[number];

// Null for an application that no longer waits for anything: the event left
// the list between two queries.
export const upcomingStatusOf = (
  status: ApplicationStatus | null,
): Exclude<UpcomingStatus, 'HOST'> | null =>
  status === 'APPROVED' || status === 'SUBSTITUTE' || status === 'PENDING'
    ? status
    : null;

// The last three tell the host what to do about the event; 0 and false to
// everyone else.
export type MyUpcomingEvent = {
  status: UpcomingStatus;
  event: EventListItem;
  pendingRequestCount: number;
  needsPeople: boolean;
  canBoost: boolean;
};

export type MyPastEvent = {
  isHost: boolean;
  // How the person's application ended; null on an event they organized.
  status: ApplicationStatus | null;
  event: EventListItem;
  // Called off; true also where the status is WITHDRAWN or REJECTED, which
  // says only what became of the application.
  isEventCancelled: boolean;
  // Only ever about the person asking: nobody else learns who rated whom.
  canRateOrganizer: boolean;
  participantsToRate: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

// How long before the start the host hears that people are missing: late enough
// not to nag for weeks, early enough to still invite someone.
export const NEEDS_PEOPLE_NOTICE_MS = 3 * DAY_MS;

// The organizers of an event an administrator hid can do nothing about it.
export const isOpenToHost = (
  event: Pick<EventListItem, 'startAt' | 'isHidden'>,
  now: Date,
): boolean => !event.isHidden && event.startAt.getTime() > now.getTime();

export const needsPeople = (
  event: Pick<
    EventListItem,
    'startAt' | 'isHidden' | 'takenCount' | 'minParticipants'
  >,
  now: Date,
): boolean =>
  isOpenToHost(event, now) &&
  event.startAt.getTime() - now.getTime() <= NEEDS_PEOPLE_NOTICE_MS &&
  event.takenCount < event.minParticipants;

// Whether the person may have the event promoted and topped, premium aside:
// its main organizer, while the public list shows it. Every list here holds
// only published events ahead where this is asked.
export const canBoost = (
  event: Pick<
    EventListItem,
    'organizerId' | 'visibility' | 'isHidden' | 'startAt'
  >,
  userId: string,
  now: Date,
): boolean =>
  event.organizerId === userId &&
  isToppable({ ...event, status: 'PUBLISHED' }, now);

// What waits for the person, in the order the overview lists it. `count`: the
// waiting requests, the people missing, or the participants to rate; 1 for the
// kinds that are about one thing.
export const REMINDER_KINDS = [
  'JOIN_REQUESTS',
  'MISSING_PEOPLE',
  'FREED_SEAT',
  'RATE_ORGANIZER',
  'RATE_PARTICIPANTS',
] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export type MyReminder = {
  kind: ReminderKind;
  count: number;
  event: EventListItem;
  // Where people are missing: the host may also get the event noticed.
  canBoost: boolean;
};

// A saved event the person still decides about, with whether they watch it for
// a free seat, whether one is there for them now, and whether they may start
// to watch (full, and nothing else keeps them from asking to join).
export type MySavedEvent = EventListItem & {
  watchesFreeSpot: boolean;
  hasFreedSpot: boolean;
  canWatchFreeSpot: boolean;
};

// ADR-0057: what the person has that would count to the limits without
// premium (ADR-0055), beside those limits. A member is over them without ever
// meeting them; the overview says so. Only ever about the person asking.
export type LimitUse = { count: number; freeLimit: number };

export type FreeLimitsUse = { events: LimitUse; watching: LimitUse };
