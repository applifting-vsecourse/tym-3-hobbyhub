import { api } from "@/lib/api-client"

import { directMessageSchema, type DirectMessage } from "@/features/chat/api/chatSchemas"
import type { MessageReaction } from "@/features/chat/lib/messageReactions"

export async function sendDirectMessage({
  friendId,
  body,
  replyToId,
}: {
  friendId: string
  body: string
  /** The message this one answers. */
  replyToId?: string
}): Promise<DirectMessage> {
  return directMessageSchema.parse(
    await api
      .post(`conversations/${friendId}/messages`, {
        json: { body, ...(replyToId ? { replyToId } : {}) },
      })
      .json(),
  )
}

/** Sets my one reaction to a message; null takes it away. */
export async function reactToMessage({
  friendId,
  messageId,
  reaction,
}: {
  friendId: string
  messageId: string
  reaction: MessageReaction | null
}): Promise<DirectMessage> {
  const path = `conversations/${friendId}/messages/${messageId}/reaction`
  const response = reaction ? api.put(path, { json: { reaction } }) : api.delete(path)
  return directMessageSchema.parse(await response.json())
}

export async function markConversationRead(friendId: string): Promise<void> {
  await api.post(`conversations/${friendId}/read`)
}
