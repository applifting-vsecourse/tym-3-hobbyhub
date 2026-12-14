export const eventMessageKeys = {
  all: () => ["event-message"] as const,
  state: (eventId: string) => [...eventMessageKeys.all(), eventId] as const,
}
