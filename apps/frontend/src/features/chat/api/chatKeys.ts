import { chatRootKey } from "@/lib/friend-requests"

export const chatKeys = {
  all: () => chatRootKey,
  conversations: () => [...chatKeys.all(), "conversations"] as const,
  unreadCount: () => [...chatKeys.all(), "unread-count"] as const,
  messages: (friendId: string) => [...chatKeys.all(), "messages", friendId] as const,
}
