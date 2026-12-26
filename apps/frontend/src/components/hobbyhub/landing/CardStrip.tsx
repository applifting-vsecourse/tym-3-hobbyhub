import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type CardStripProps = {
  /** What each card is keyed by, and the card itself. */
  cards: { id: string; card: ReactNode }[]
  /**
   * `grid` fills the width from `md` and is a strip on a phone only; `strip`
   * scrolls sideways at every width.
   */
  layout: "grid" | "strip"
}

/**
 * The cards of a landing page section. Sideways, the last visible card is cut
 * off at the edge (of the window on a phone), which is what shows it scrolls.
 */
export function CardStrip({ cards, layout }: CardStripProps) {
  return (
    <ul
      className={cn(
        // The padding, taken back by the margin, keeps a focus ring from being cut off.
        "relative -my-1 scrollbar-none flex gap-3 overflow-x-auto py-1 max-md:bleed-page md:-mx-1 md:gap-5 md:px-1",
        layout === "grid" && "md:grid md:grid-cols-[repeat(auto-fit,minmax(14.375rem,1fr))]",
      )}
    >
      {cards.map(({ id, card }) => (
        <li
          key={id}
          className={cn(
            "shrink-0",
            layout === "grid" ? "w-65.5 md:w-auto md:max-w-104" : "w-85.5 max-w-[88vw] md:w-93",
          )}
        >
          {card}
        </li>
      ))}
    </ul>
  )
}
