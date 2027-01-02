// Shared keys of the "my events" overview. Lives in lib/ so the event
// and participation-request features can both invalidate it after they change
// something the overview shows, without importing each other.
export const myEventsKeys = {
  all: () => ["my-events"] as const,
  // Per user, so the next person signing in on this device never sees the
  // overview of the one before.
  upcoming: (userId: string) => [...myEventsKeys.all(), "upcoming", userId] as const,
  // Every filter combination is its own list.
  history: (userId: string, filters: object) =>
    [...myEventsKeys.all(), "history", userId, filters] as const,
  // What waits for the person; a watched event that got a free seat is there.
  remindersAll: () => [...myEventsKeys.all(), "reminders"] as const,
  reminders: (userId: string) => [...myEventsKeys.remindersAll(), userId] as const,
  // The "Uložené" list.
  savedAll: () => [...myEventsKeys.all(), "saved"] as const,
  saved: (userId: string) => [...myEventsKeys.savedAll(), userId] as const,
  // What the person has beside the limits without premium: it changes with
  // the events they host and the ones they watch.
  freeLimitsAll: () => [...myEventsKeys.all(), "free-limits"] as const,
  freeLimits: (userId: string) => [...myEventsKeys.freeLimitsAll(), userId] as const,
}
