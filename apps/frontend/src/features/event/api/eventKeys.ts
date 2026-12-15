import { eventsRootKey } from "@/lib/friend-requests"

import type { GroupEventPeriod } from "@/features/event/api/eventSchemas"

/** The visitor's position, rounded, so a small move does not refetch. */
export type NearPoint = { latitude: number; longitude: number }

export type EventListFilters = {
  /** Activity ids; none means every activity. */
  activityIds: string[]
  /** Part of the title, place or activity; empty means no search. */
  search: string
  /** Part of the place, city or district; empty means anywhere. */
  location: string
  /** First day (YYYY-MM-DD) an event starts on; empty means no lower bound. */
  dateFrom?: string
  /** Last day (YYYY-MM-DD) an event starts on; empty means no upper bound. */
  dateTo?: string
  /** Only events that still have a free seat (#214). */
  freeSpotsOnly?: boolean
  /** #215: only events that start within a few hours ("Last minute"). */
  lastMinute?: boolean
  /** Contribution per seat in CZK, inclusive; empty means no bound (#214). */
  priceFrom?: string
  priceTo?: string
  /** Hours from start to end, inclusive; empty means no bound. */
  hoursFrom?: string
  hoursTo?: string
  /** How many people the event holds, inclusive; empty means no bound. */
  capacityFrom?: string
  capacityTo?: string
  /** Sort nearest first from here; otherwise soonest first. */
  near?: NearPoint
  /** #261: only events within `radiusKm` of this place; nearest first around it. */
  around?: NearPoint & { radiusKm: number }
  /**
   * #304: only events of the groups of this signed-in user, their group-only
   * ones included. The id keeps one person's list from showing to another.
   */
  myGroupsOf?: string
}

export const eventKeys = {
  // The root removing a friend refreshes too (lib/friend-requests).
  all: () => eventsRootKey,
  lists: () => [...eventKeys.all(), "list"] as const,
  list: (filters: EventListFilters) => [...eventKeys.lists(), filters] as const,
  // Every event with a place, for the map: all pages of one filter.
  map: (filters: EventListFilters) => [...eventKeys.lists(), "map", filters] as const,
  // Detail (F-02.4). Keyed by viewer too: a group-only event (F-07.2) shows to
  // its group's members only, so signing out must not leave it in the cache.
  // And by the invite link, which opens a private one (#301).
  details: () => [...eventKeys.all(), "detail"] as const,
  detail: (id: string) => [...eventKeys.details(), id] as const,
  detailFor: (id: string, viewerId: string | null, invite?: string) =>
    [...eventKeys.detail(id), viewerId, invite ?? null] as const,
  // The few events like the one in a detail; they follow who asks (blocks).
  similarFor: (id: string, viewerId: string | null, invite?: string) =>
    [...eventKeys.all(), "similar", id, viewerId, invite ?? null] as const,
  // F-07.2: the events of a group on its page. Members get the group-only and
  // past ones too, so whether the viewer is one is part of the key.
  groupEvents: (
    groupId: string,
    period: GroupEventPeriod,
    viewerId: string | null,
    isMember: boolean,
  ) => [...eventKeys.all(), "group", groupId, period, viewerId, isMember] as const,
  // The exact address and contacts of one person's seat (F-06.5): keyed by
  // user, so a switch of account never shows the previous one's data.
  participantInfo: (id: string, userId: string) =>
    [...eventKeys.all(), "participant-info", id, userId] as const,
  // The invite link of a private event (#301): for its organizers, so keyed by
  // user like the rest of what one person sees.
  inviteLink: (id: string, userId: string) =>
    [...eventKeys.all(), "invite-link", id, userId] as const,
  // The organizer's full view (F-05.10).
  managed: (id: string) => [...eventKeys.all(), "managed", id] as const,
  // #226: the upcoming events of my friends („Akce přátel“), keyed by viewer
  // so a switch of account never shows the previous one's friends.
  friendsEvents: (viewerId: string) => [...eventKeys.all(), "friends", viewerId] as const,
  // #226: a friend's events on their profile, past or upcoming.
  personEvents: (userId: string, period: GroupEventPeriod) =>
    [...eventKeys.all(), "person", userId, period] as const,
  cancellationReasons: () => ["cancellation-reasons"] as const,
}
