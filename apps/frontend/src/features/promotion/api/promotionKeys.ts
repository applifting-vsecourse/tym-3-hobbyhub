export const promotionKeys = {
  all: () => ["promotions"] as const,
  // Whose: the promotions are the signed-in user's own.
  overview: (userId: string) => [...promotionKeys.all(), "overview", userId] as const,
}
