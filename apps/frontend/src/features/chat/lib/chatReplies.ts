import { useSyncExternalStore } from "react"

import type { DirectMessage } from "@/features/chat/api/chatSchemas"

// Which message the person is answering in each conversation. Like the
// drafts it outlives the panel and the page, or a half-written answer would
// go out as an ordinary message.
const targets = new Map<string, DirectMessage>()
const listeners = new Set<() => void>()
// The field each open conversation writes in, so choosing a message to answer
// can move the focus there in the tap itself: iOS opens the keyboard only for
// a focus the tap gave, not for one set after the next render.
const fields = new Map<string, HTMLTextAreaElement>()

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
    fields.get(friendId)?.focus()
  },
  cancel: (friendId: string) => {
    targets.delete(friendId)
    notify()
  },
  /** After the answer went out: unless another message was chosen meanwhile. */
  finish: (friendId: string, messageId: string) => {
    if (targets.get(friendId)?.id === messageId) chatReplies.cancel(friendId)
  },
  setField: (friendId: string, field: HTMLTextAreaElement | null) => {
    if (field) fields.set(friendId, field)
    else fields.delete(friendId)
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
