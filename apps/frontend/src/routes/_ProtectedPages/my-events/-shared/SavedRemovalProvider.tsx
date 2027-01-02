import type { ReactNode } from "react"

import { useRemoveFromInterestList } from "@/features/event-interest/hooks/useRemoveFromInterestList"

import { SavedRemovalContext } from "./savedRemoval"

/**
 * Holds the removals that can still be taken back above every page of Moje akce:
 * "Vrátit" has to work also after going from the overview to the whole list.
 */
export function SavedRemovalProvider({ children }: { children: ReactNode }) {
  const removal = useRemoveFromInterestList()

  return <SavedRemovalContext value={removal}>{children}</SavedRemovalContext>
}
