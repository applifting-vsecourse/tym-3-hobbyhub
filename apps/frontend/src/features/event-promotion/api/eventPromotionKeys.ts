export const eventPromotionKeys = {
  all: () => ["event-promotion"] as const,
  // Per user: the limit in it is the organizer's own.
  state: (eventId: string, userId: string) =>
    [...eventPromotionKeys.all(), eventId, userId] as const,
}
