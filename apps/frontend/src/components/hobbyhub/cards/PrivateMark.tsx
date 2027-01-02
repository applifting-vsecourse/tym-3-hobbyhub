import { Lock } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

/**
 * The small lock after the title of a private event in its organizer's
 * list. Not gold: gold after a title means paid promotion (`PromotedMark`).
 * Screen readers hear it in words, a mouse sees them on hover. `surface`: `dark`
 * on the signal surface, whose colours are the page's turned around.
 */
export function PrivateMark({ surface = "light" }: { surface?: "light" | "dark" }) {
  const { t } = useTranslation()
  const label = t("hobbyhub.privateMark")

  // The space before it keeps the title and the label apart, on screen and in
  // the accessible name alike. `relative` keeps the `sr-only` label at the
  // lock, as in `PromotedMark`.
  return (
    <>
      {" "}
      <span
        title={label}
        className={cn(
          "relative inline-flex align-[-0.125em]",
          surface === "dark" ? "text-signal-soft" : "text-muted-foreground",
        )}
      >
        <Lock
          aria-hidden
          className="size-4"
        />
        <span className="sr-only">{label}</span>
      </span>
    </>
  )
}
