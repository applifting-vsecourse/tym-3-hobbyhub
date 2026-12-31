// Shared keys of the "my events" overview. Lives in lib/ so the event
// and participation-request features can both invalidate it after they change
// something the overview shows, without importing each other.
export const myEventsKeys = {
  all: () => ["my-events"] as const,
  // Per user, so the next person signing in on this device never sees the
  // overview of the one before.
  // Every filter combination is its own list.
  applications: (userId: string, filters: object) =>
    [...myEventsKeys.all(), "applications", userId, filters] as const,
  hosted: (userId: string, filters: object) =>
    [...myEventsKeys.all(), "hosted", userId, filters] as const,
  // The "Zajímá mě" list, every filter of it at once and one of them.
  interestedAll: () => [...myEventsKeys.all(), "interested"] as const,
  interested: (userId: string, filters: object) =>
    [...myEventsKeys.interestedAll(), userId, filters] as const,
  // What the person has beside the limits without premium: it changes with
  // the events they host and the ones they watch.
  freeLimitsAll: () => [...myEventsKeys.all(), "free-limits"] as const,
  freeLimits: (userId: string) => [...myEventsKeys.freeLimitsAll(), userId] as const,
}
