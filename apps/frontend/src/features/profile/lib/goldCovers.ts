import type { ReactNode } from "react"

/**
 * The gold covers of premium as the page brings them to the form; the premium
 * feature owns the offer.
 */
export type GoldCoversSlot = {
  /** The person has premium and may choose one. */
  isUnlocked: boolean
  /** Back from unlocking them: the choice of covers opens at once. */
  isPickerOpen?: boolean
  /** The offer for someone without premium, open or closed. */
  renderOffer: (props: {
    isOpen: boolean
    onOpenChange: (isNextOpen: boolean) => void
  }) => ReactNode
}
