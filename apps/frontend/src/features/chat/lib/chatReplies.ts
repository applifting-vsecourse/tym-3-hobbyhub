import { useSyncExternalStore } from "react"

import type { DirectMessage } from "@/features/chat/api/chatSchemas"

// Which message the person is answering in each conversation. Like the
// drafts it outlives the panel and the page, or a half-written answer would
// go out as an ordinary message.
const targets = new Map<string, DirectMessage>()
const listeners = new Set<() => void>()

const notify = () => {
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const chatReplies = {
  start: (friendId: string, message: DirectMessage) => {
    targets.set(friendId, message)
    notify()
  },
  cancel: (friendId: string) => {
    targets.delete(friendId)
    notify()
  },
  clear: () => {
    targets.clear()
    notify()
  },
}

export function useReplyTarget(friendId: string): DirectMessage | null {
  const get = () => targets.get(friendId) ?? null
  return useSyncExternalStore(subscribe, get, get)
}
