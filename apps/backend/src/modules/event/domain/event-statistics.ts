import { EVENT_LIST_TIME_ZONE } from '@/modules/event/domain/event';

// The statistics of an event for its main organizer with premium: how much
// interest it drew. Numbers only; who opened the event, asked or cancelled is
// not among them. People blocked from the organizer are not counted at all.

/** How many days the chart shows at most. */
export const STATISTICS_MAX_DAYS = 14;

/** A calendar day where the events are (YYYY-MM-DD) and its opens. */
export type DayViews = { day: string; views: number };

export type EventSeatCounts = {
  /** People who ever asked to join, whatever came of it. */
  requested: number;
  /** People who got a seat, also those who gave it back. */
  approved: number;
  /** Of those, the ones whose seat was cancelled. */
  cancelled: number;
};

export type EventStatistics = EventSeatCounts & {
  views: number;
  /** The first day with an open; null while nobody opened the event. */
  viewsSince: string | null;
  /** The last days, a quiet one with 0; empty while there is none. */
  days: DayViews[];
};

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: EVENT_LIST_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar day of a moment, as the people around the event live it. */
export const statisticsDayOf = (at: Date): string => dayFormat.format(at);

const DAY_MS = 24 * 60 * 60 * 1000;

const addDays = (day: string, count: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS)
    .toISOString()
    .slice(0, 10);

/**
 * Puts the statistics together from the days that had an open. The chart ends
 * today, or on the day the event ended, and never starts before the first open.
 */
export const eventStatisticsOf = (
  dayViews: readonly DayViews[],
  seats: EventSeatCounts,
  { endAt, now }: { endAt: Date; now: Date },
): EventStatistics => {
  const byDay = new Map(dayViews.map(({ day, views }) => [day, views]));
  const viewsSince = [...byDay.keys()].sort()[0] ?? null;
  const lastDay = statisticsDayOf(endAt < now ? endAt : now);
  const days: DayViews[] = [];
  if (viewsSince !== null) {
    for (let back = STATISTICS_MAX_DAYS - 1; back >= 0; back -= 1) {
      const day = addDays(lastDay, -back);
      // ISO days compare as text.
      if (day >= viewsSince) days.push({ day, views: byDay.get(day) ?? 0 });
    }
  }
  return {
    ...seats,
    views: dayViews.reduce((sum, { views }) => sum + views, 0),
    viewsSince,
    days,
  };
};
