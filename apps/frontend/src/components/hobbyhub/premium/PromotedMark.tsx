import { Crown } from "lucide-react"
import { useTranslation } from "react-i18next"

/**
 * #300: the small gold crown after the title of a promoted event in a list.
 * Paid promotion is labelled wherever the event is shown (visibility matrix);
 * screen readers hear it in words, a mouse sees them on hover.
 */
export function PromotedMark() {
  const { t } = useTranslation()
  const label = t("hobbyhub.promotedMark")

  // The space before it keeps the title and the label apart, on screen and in
  // the accessible name alike. `relative` keeps the absolute `sr-only` label
  // at the crown: without it, a mark in a sideways strip of cards placed the
  // label off the screen, the page grew wider than the phone, and a sheet's
  // scroll lock took the difference for a scrollbar and squeezed the page.
  return (
    <>
      {" "}
      <span
        title={label}
        className="relative inline-flex align-[-0.125em] text-premium"
      >
        <Crown
          aria-hidden
          className="size-4"
        />
        <span className="sr-only">{label}</span>
      </span>
    </>
  )
}
