export const eventMessageKeys = {
  all: () => ["event-message"] as const,
  state: (eventId: string) => [...eventMessageKeys.all(), eventId] as const,
  board: (eventId: string) => [...eventMessageKeys.all(), "board", eventId] as const,
}
