// Shared keys of the landing page. Lives in lib/ so the event and
// participation-request features can invalidate it after a change its events
// show (a seat taken or given up, a request, an edited event), without
// importing the landing feature.
export const landingKeys = {
  all: () => ["landing"] as const,
  // The page depends on who asks (their home, their own state on the events)
  // and, when "near" goes by city, on the city they picked.
  page: (viewerId: string | null, city: string | null) =>
    [...landingKeys.all(), "page", viewerId, city] as const,
}
