export const eventStatisticsKeys = {
  all: () => ["event-statistics"] as const,
  // Per user: the numbers are for the main organizer only, so a switch of
  // account never shows them to the next person.
  event: (eventId: string, userId: string) =>
    [...eventStatisticsKeys.all(), eventId, userId] as const,
}
