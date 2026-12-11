import type { EventListItem } from "@/features/event/api/eventSchemas"

export type FriendsEventsProps = {
  /** Who is signed in: the friends are theirs. */
  viewerId: string
  /** Display name of an event's activity; the activity feature owns the translation. */
  activityLabel: (activity: EventListItem["activity"]) => string
  /** Injectable so "today" is stable in tests. */
  now?: Date
}
