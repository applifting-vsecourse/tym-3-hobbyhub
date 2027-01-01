import { Megaphone } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PremiumChoice } from "@/components/hobbyhub/premium/PremiumChoice"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import type { EventPromotionState } from "@/features/event-promotion/api/eventPromotionSchemas"
import { formatLongDate } from "@/features/event-promotion/lib/formatLongDate"
import {
  isEverythingSpent,
  promotionOptionOf,
  promotionRefusalText,
} from "@/features/event-promotion/lib/promotionOption"

type PromotionChoiceProps = {
  /** Null without premium; the sheet leads to it, once for both choices. */
  state: EventPromotionState | null
  isPromoted: boolean
  /** The activity as the page names it: those who like it are invited. */
  activityLabel: string
  /** Goes on to the confirmation; nothing is used before it. */
  onChoose: () => void
}

/** "Propagovat akci" in the sheet the organizer chooses from (ADR-0034, ADR-0043). */
export function PromotionChoice({
  state,
  isPromoted,
  activityLabel,
  onChoose,
}: PromotionChoiceProps) {
  const { t, i18n } = useTranslation()

  if (!state) {
    // Whom it reached is for premium only.
    return isPromoted ? (
      <PremiumChoice
        icon={Megaphone}
        title={t("eventBoost.promotion.done")}
        text={t("eventPromotion.violations.ALREADY_PROMOTED")}
        isDone
      />
    ) : (
      <PremiumChoice
        icon={Megaphone}
        title={t("eventPromotion.open")}
        text={t("eventPromotion.noPremium")}
      />
    )
  }

  const { recipients } = state
  const option = promotionOptionOf(state, isPromoted)
  const allowance = {
    remaining: state.remaining,
    limit: state.limit,
    renewsAt: state.periodEndsAt,
  }

  if (option === "done") {
    return (
      <PremiumChoice
        icon={Megaphone}
        title={t("eventBoost.promotion.done")}
        text={
          recipients.size === "COUNTED"
            ? t("eventBoost.promotion.reached", { count: recipients.count })
            : t("eventBoost.promotion.reachedFew")
        }
        isDone
      />
    )
  }

  const choice = {
    icon: Megaphone,
    title: t("eventPromotion.open"),
    text: t("eventBoost.promotion.text", { activity: activityLabel }),
    allowance,
  }

  if (option === "refused") {
    if (isEverythingSpent(state)) {
      return (
        <PremiumChoice
          {...choice}
          allowance={{
            ...allowance,
            label: t("eventBoost.promotion.allSpent", {
              limit: state.paid.limit,
              date: formatLongDate(i18n.resolvedLanguage, state.periodEndsAt),
            }),
          }}
        />
      )
    }
    const date = formatLongDate(i18n.resolvedLanguage, state.periodEndsAt)
    return (
      <PremiumChoice
        {...choice}
        text={state.violations.map((violation) => promotionRefusalText(t, violation, state, date))}
        // The reason says already that the month is used up, and until when.
        allowance={state.violations.includes("LIMIT_REACHED") ? undefined : allowance}
      />
    )
  }

  return (
    <PremiumChoice
      {...choice}
      action={
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onChoose}
        >
          {option === "paid"
            ? t("eventBoost.promotion.paidAction", {
                price: formatMoney(
                  state.paid.price.amount,
                  state.paid.price.currency,
                  i18n.resolvedLanguage,
                ),
              })
            : t("eventBoost.promotion.action")}
        </Button>
      }
    />
  )
}
