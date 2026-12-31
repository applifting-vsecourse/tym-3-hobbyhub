import { useTranslation } from "react-i18next"

import { PremiumCareBand } from "@/components/hobbyhub/premium/PremiumCareBand"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"

const TAKEN = 5
const SEATS = 8
const REACHED = 43

/** An event missing players, and what the promotion did about it. */
export function PromotionPreview() {
  const { t } = useTranslation()

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <div className="flex flex-col gap-3 rounded-lg bg-signal p-4 text-signal-foreground">
        <div className="flex items-center justify-between gap-3">
          <p className="typo-h3">{t("events.detail.roster")}</p>
          <span className="rounded-full bg-signal-foreground px-2 py-1 typo-small text-signal">
            {t("events.detail.missingToMin", { count: SEATS - TAKEN })}
          </span>
        </div>
        <RosterSeats
          surface="dark"
          taken={TAKEN}
          capacity={SEATS}
        />
      </div>
      <PremiumCareBand
        title={t("eventPromotion.care.title")}
        note={t("eventPromotion.care.note")}
        facts={[
          { figure: String(REACHED), text: t("eventPromotion.care.reached", { count: REACHED }) },
        ]}
      />
    </div>
  )
}
