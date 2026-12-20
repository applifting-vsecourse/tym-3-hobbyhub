export const chatKeys = {
  all: () => ["chat"] as const,
  conversations: () => [...chatKeys.all(), "conversations"] as const,
  unreadCount: () => [...chatKeys.all(), "unread-count"] as const,
  messages: (friendId: string) => [...chatKeys.all(), "messages", friendId] as const,
}
