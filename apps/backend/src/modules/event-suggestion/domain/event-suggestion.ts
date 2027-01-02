import { AroundFilter, EventListItem } from '@/modules/event/domain/event';

/** How many events the end of the onboarding offers. */
export const SUGGESTED_EVENTS_LIMIT = 3;
/** An event that starts sooner is too late to get to. */
export const SUGGESTION_LEAD_MINUTES = 90;

/**
 * What to look for. With activities each of them gives its soonest event
 * first, so three football matches do not push out the one yoga class; without
 * them the soonest events of all.
 */
export type SuggestionSelection = {
  activityIds: string[];
  /** Within the radius of a point; an event without a position is left out. */
  around?: AroundFilter;
  startsAfter: Date;
  limit: number;
};

export type SuggestedEvent = { id: string; distanceKm: number | null };

export type EventSuggestions = {
  /**
   * The events are of the activities the person picked. False when they picked
   * none, or when none of theirs has a free seat and others stand in.
   */
  isOwnActivities: boolean;
  events: EventListItem[];
};

/** The first start an event may have to be suggested now. */
export const suggestedFrom = (now: Date): Date =>
  new Date(now.getTime() + SUGGESTION_LEAD_MINUTES * 60 * 1000);
