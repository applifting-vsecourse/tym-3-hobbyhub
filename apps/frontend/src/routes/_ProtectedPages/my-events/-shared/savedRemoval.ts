import { createContext, useContext } from "react"

import type { useRemoveFromInterestList } from "@/features/event-interest/hooks/useRemoveFromInterestList"

type SavedRemoval = ReturnType<typeof useRemoveFromInterestList>

/** Filled by `SavedRemovalProvider`. */
export const SavedRemovalContext = createContext<SavedRemoval | null>(null)

/** Removing a saved event, with the rows on their way out. */
export function useSavedRemoval(): SavedRemoval {
  const removal = useContext(SavedRemovalContext)
  if (!removal) throw new Error("useSavedRemoval needs SavedRemovalProvider above it")
  return removal
}
