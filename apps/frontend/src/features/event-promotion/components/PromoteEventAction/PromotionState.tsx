import type { TFunction } from "i18next"
import { BadgeCheck, Bell, Clock, Heart, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumAllowance } from "@/components/hobbyhub/PremiumAllowance"
import { PremiumFacts } from "@/components/hobbyhub/PremiumFacts"
import { Alert, AlertDescription } from "@/components/ui/alert"

import type {
  EventPromotionState,
  PromotionViolation,
} from "@/features/event-promotion/api/eventPromotionSchemas"
import { formatLongDate } from "@/features/event-promotion/components/PromoteEventAction/formatLongDate"

const FACTS: { icon: LucideIcon; key: "who" | "how" | "label" }[] = [
  { icon: Heart, key: "who" },
  { icon: Bell, key: "how" },
  { icon: BadgeCheck, key: "label" },
]

/**
 * #334: with the included promotions used, the reason says whether paying
 * would help: not when the paid ones are used too, or too few are reached.
 */
const violationText = (
  t: TFunction,
  violation: PromotionViolation,
  state: EventPromotionState,
  date: string,
): string => {
  if (violation === "LIMIT_REACHED") {
    if (state.paid.violations.includes("PAID_LIMIT_REACHED")) {
      return t("eventPromotion.paid.allSpent", { date })
    }
    if (state.paid.violations.includes("TOO_FEW_RECIPIENTS")) {
      return t("eventPromotion.paid.tooFew", { date })
    }
  }
  return t(`eventPromotion.violations.${violation}`, { date })
}

export function PromotionState({ state, isSoon }: { state: EventPromotionState; isSoon: boolean }) {
  const { t, i18n } = useTranslation()
  const { promotedAt, violations } = state
  const formatDate = (date: Date) => formatLongDate(i18n.resolvedLanguage, date)
  const allowance = (
    <div className="border-t border-border pt-4">
      <PremiumAllowance
        remaining={state.remaining}
        limit={state.limit}
        label={t("eventPromotion.remaining", {
          count: state.remaining,
          limit: state.limit,
          date: formatDate(state.periodEndsAt),
        })}
      />
    </div>
  )

  if (promotedAt) {
    return (
      <>
        <p className="typo-body text-foreground">
          {t("eventPromotion.promotedOn", { date: formatDate(promotedAt) })}
        </p>
        {allowance}
      </>
    )
  }

  if (violations.length > 0) {
    return (
      <>
        <ul className="flex flex-col gap-2 typo-body text-foreground">
          {violations.map((violation) => (
            <li key={violation}>
              {violationText(t, violation, state, formatDate(state.periodEndsAt))}
            </li>
          ))}
        </ul>
        {allowance}
      </>
    )
  }

  return (
    <>
      <PremiumFacts
        facts={FACTS.map(({ icon, key }) => ({ icon, text: t(`eventPromotion.facts.${key}`) }))}
      />
      {isSoon ? (
        <Alert>
          <Clock aria-hidden />
          <AlertDescription>{t("eventPromotion.soon")}</AlertDescription>
        </Alert>
      ) : null}
      {allowance}
      <p className="typo-small text-muted-foreground">{t("eventPromotion.once")}</p>
    </>
  )
}
