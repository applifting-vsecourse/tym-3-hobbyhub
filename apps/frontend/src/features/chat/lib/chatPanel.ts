import { useSyncExternalStore } from "react"

import { chatReplies } from "@/features/chat/lib/chatReplies"

/**
 * The messages panel on a computer, outside React: it stays as it was across
 * pages, including the pages with an `AppShell` of their own. Null `friendId`
 * is the overview.
 */
type PanelState = { isOpen: boolean; friendId: string | null }

let state: PanelState = { isOpen: false, friendId: null }
const listeners = new Set<() => void>()

const set = (next: PanelState) => {
  state = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const chatPanel = {
  open: (friendId: string | null = state.friendId) => set({ isOpen: true, friendId }),
  close: () => set({ ...state, isOpen: false }),
  showOverview: () => set({ ...state, friendId: null }),
}

export function useChatPanel(): PanelState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
}

/**
 * The panel closed on the overview and nothing half-written: after a sign-out,
 * so the next person in this window finds nothing of the one before.
 */
export function resetChatPanel(): void {
  set({ isOpen: false, friendId: null })
  drafts.clear()
  chatReplies.clear()
}

// What the person started writing to each friend, kept until it is sent:
// it survives closing the panel, another page and the phone's back button.
const drafts = new Map<string, string>()

export const chatDrafts = {
  get: (friendId: string): string => drafts.get(friendId) ?? "",
  set: (friendId: string, text: string) => {
    if (text === "") drafts.delete(friendId)
    else drafts.set(friendId, text)
  },
}
