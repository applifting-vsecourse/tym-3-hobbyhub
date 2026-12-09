export const eventPromotionKeys = {
  all: () => ["event-promotion"] as const,
  // Per user: the limit in it is the organizer's own.
  state: (eventId: string, userId: string) =>
    [...eventPromotionKeys.all(), eventId, userId] as const,
  usage: (userId: string) => [...eventPromotionKeys.all(), "usage", userId] as const,
  // #334: one per result the gateway brought back. Outside `all()`, so
  // refreshing the promotions after it does not hand the result over again.
  checkoutCompletion: (result: string) => ["event-promotion-checkout", result] as const,
}
