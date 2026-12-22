// What the landing page shows. Plain TypeScript: no Nest, no Prisma,
// no HTTP.

import {
  EVENT_LIST_TIME_ZONE,
  type EventListItem,
  type LandingCity,
  type ViewerEventState,
} from '@/modules/event/domain/event';

/** "Top akce" and "Ve tvém okolí". */
export const LANDING_EVENTS_PER_ROW = 5;
/** The week starts today, so the last day is never the same weekday again. */
export const LANDING_WEEK_DAYS = 7;
/** How many events a day of the week names; the rest is on the event list. */
export const LANDING_EVENTS_PER_DAY = 3;
/** How many cities the visitor may pick from for "near". */
export const LANDING_CITIES_LIMIT = 12;
export const LANDING_CITY_MAX_LENGTH = 100;

/** The calendar day in Prague at the instant, YYYY-MM-DD. */
export const pragueDayOf = (now: Date): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: EVENT_LIST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

/** Today in Prague and the six days after it, YYYY-MM-DD. */
export const landingWeekOf = (now: Date): string[] => {
  const [year, month, date] = pragueDayOf(now).split('-').map(Number);
  // Counted in UTC, where no day is an hour longer or shorter.
  return Array.from({ length: LANDING_WEEK_DAYS }, (_, index) =>
    new Date(Date.UTC(year, month - 1, date + index))
      .toISOString()
      .slice(0, 10),
  );
};

export type LandingEvent = EventListItem & {
  /** What the viewer already is on the event; null for a visitor. */
  viewerState: ViewerEventState | null;
};

/** `error`: this part could not be loaded; the others are fine. */
export type LandingStatus = 'ok' | 'error';

export type LandingRow = { status: LandingStatus; events: LandingEvent[] };

export type LandingDay = {
  /** YYYY-MM-DD in Prague. */
  date: string;
  /** All the day's events with a free seat, not just the named ones. */
  eventCount: number;
  events: LandingEvent[];
};

export type LandingWeek = { status: LandingStatus; days: LandingDay[] };

/**
 * How "Ve tvém okolí" was picked: around the home within the travel radius,
 * or in a city (the visitor's pick, or the home city without a radius). The
 * home goes back to its owner only, for the link to the event list.
 */
export type LandingPlace =
  | {
      mode: 'radius';
      radiusKm: number;
      city: string;
      latitude: number;
      longitude: number;
    }
  | { mode: 'city'; city: string };

export type Landing = {
  week: LandingWeek;
  top: LandingRow;
  /** Null when there is no city to look in. */
  near: (LandingRow & { place: LandingPlace }) | null;
  /** The cities to pick from when "near" goes by city; empty otherwise. */
  cities: LandingCity[];
};
