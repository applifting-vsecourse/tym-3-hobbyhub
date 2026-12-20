import { api } from "@/lib/api-client"

import { directMessageSchema, type DirectMessage } from "@/features/chat/api/chatSchemas"

export async function sendDirectMessage({
  friendId,
  body,
}: {
  friendId: string
  body: string
}): Promise<DirectMessage> {
  return directMessageSchema.parse(
    await api.post(`conversations/${friendId}/messages`, { json: { body } }).json(),
  )
}

export async function markConversationRead(friendId: string): Promise<void> {
  await api.post(`conversations/${friendId}/read`)
}
