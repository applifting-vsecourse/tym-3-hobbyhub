import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

type SubstituteOfferProps = {
  readonly approvalMode: "MANUAL" | "AUTOMATIC"
  /** Signing up as a substitute, or why not. */
  readonly action: ReactNode
}

/**
 * ADR-0051: on a full event, the way to wait for a seat. No seat is drawn
 * for it: a substitute holds none until one frees up.
 */
export function SubstituteOffer({ approvalMode, action }: SubstituteOfferProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-3">
      <p className="typo-small text-signal-soft">
        {t(
          approvalMode === "MANUAL"
            ? "events.detail.substituteOfferManual"
            : "events.detail.substituteOfferAutomatic",
        )}
      </p>
      {action}
    </div>
  )
}
