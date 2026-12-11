import type { EventListItem, GroupEventPeriod } from "@/features/event/api/eventSchemas"

export type PersonEventsProps = {
  /** Whose profile this is. */
  userId: string
  /**
   * The first page of each part the friend lets friends see, as the profile
   * brought it (read here, where its shape is known); a part they do not
   * share is absent, and so is its tab.
   */
  pages: Partial<Record<GroupEventPeriod, unknown>>
  /** When the profile loaded, so its pages count as fresh as it is. */
  loadedAt: number
  /** The part in the address; the upcoming one by default. */
  period: GroupEventPeriod
  /** Display name of an event's activity; the activity feature owns the translation. */
  activityLabel: (activity: EventListItem["activity"]) => string
  /** Injectable so "today" is stable in tests. */
  now?: Date
}
