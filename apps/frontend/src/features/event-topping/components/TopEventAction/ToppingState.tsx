import { ArrowUpToLine, BadgeCheck, CalendarClock, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumAllowance } from "@/components/hobbyhub/PremiumAllowance"
import { PremiumFacts } from "@/components/hobbyhub/PremiumFacts"

import type { ToppingAllowance } from "@/features/event-topping/api/eventToppingSchemas"
import { formatDate } from "@/features/event-topping/components/TopEventAction/formatDate"

const FACTS: { icon: LucideIcon; key: "first" | "until" | "label" }[] = [
  { icon: ArrowUpToLine, key: "first" },
  { icon: CalendarClock, key: "until" },
  { icon: BadgeCheck, key: "label" },
]

export function ToppingState({
  allowance,
  isTopped,
  price,
}: {
  allowance: ToppingAllowance | null
  isTopped: boolean
  /** #299: one more topping once the month's are spent, formatted. */
  price: string
}) {
  const { t, i18n } = useTranslation()

  if (!allowance) {
    return <p className="typo-body text-foreground">{t("eventTopping.noPremium")}</p>
  }

  const renewsOn = formatDate(i18n.resolvedLanguage, allowance.renewsAt)
  const allowanceRow = (
    <div className="border-t border-border pt-4">
      <PremiumAllowance
        remaining={allowance.remaining}
        limit={allowance.limit}
        label={t("eventTopping.remaining", {
          count: allowance.remaining,
          limit: allowance.limit,
          date: renewsOn,
        })}
      />
    </div>
  )

  if (isTopped) {
    return (
      <>
        <p className="typo-body text-foreground">{t("eventTopping.topped")}</p>
        {allowanceRow}
      </>
    )
  }

  const facts = (
    <PremiumFacts
      facts={FACTS.map(({ icon, key }) => ({ icon, text: t(`eventTopping.facts.${key}`) }))}
    />
  )

  // #299, ADR-0038: the month's are spent; one more is paid for.
  if (allowance.remaining <= 0) {
    return (
      <>
        <p className="typo-body text-foreground">
          {t("eventTopping.paid.offer", { date: renewsOn, price })}
        </p>
        {facts}
        {allowanceRow}
        <p className="typo-small text-muted-foreground">{t("eventTopping.paid.once")}</p>
      </>
    )
  }

  return (
    <>
      {facts}
      {allowanceRow}
      <p className="typo-small text-muted-foreground">{t("eventTopping.once")}</p>
    </>
  )
}
