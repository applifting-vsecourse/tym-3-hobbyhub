import { ArrowUpToLine } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumChoice } from "@/components/hobbyhub/premium/PremiumChoice"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import type { ToppingOverview } from "@/features/event-topping/api/eventToppingSchemas"
import { toppingOptionOf } from "@/features/event-topping/lib/toppingOption"

type ToppingChoiceProps = {
  /** No allowance without premium; the sheet leads to it, once for both choices. */
  overview: Pick<ToppingOverview, "allowance" | "price">
  isTopped: boolean
  /** Goes on to the confirmation; nothing is used before it. */
  onChoose: () => void
}

/** "Topovat akci" in the sheet the organizer chooses from (ADR-0037, ADR-0038). */
export function ToppingChoice({
  overview: { allowance, price },
  isTopped,
  onChoose,
}: ToppingChoiceProps) {
  const { t, i18n } = useTranslation()
  const option = toppingOptionOf(allowance, isTopped)

  if (option === "done") {
    return (
      <PremiumChoice
        icon={ArrowUpToLine}
        title={t("eventBoost.topping.done")}
        text={t("eventBoost.topping.doneText")}
        isDone
      />
    )
  }

  if (option === "noPremium") {
    return (
      <PremiumChoice
        icon={ArrowUpToLine}
        title={t("eventTopping.open")}
        text={t("eventTopping.noPremium")}
      />
    )
  }

  return (
    <PremiumChoice
      icon={ArrowUpToLine}
      title={t("eventTopping.open")}
      text={t("eventBoost.topping.text")}
      allowance={allowance ?? undefined}
      action={
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onChoose}
        >
          {option === "paid"
            ? t("eventBoost.topping.paidAction", {
                price: formatMoney(price.amount, price.currency, i18n.resolvedLanguage),
              })
            : t("eventBoost.topping.action")}
        </Button>
      }
    />
  )
}
