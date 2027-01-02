import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { PromotionChoice } from "@/features/event-promotion/components/PromotionChoice"
import { ToppingChoice } from "@/features/event-topping/components/ToppingChoice"

import { ChoiceLoadError } from "./ChoiceLoadError"
import type { BoostedEvent, BoostOptions } from "./useBoostOptions"

type BoostChoicesProps = {
  event: BoostedEvent
  options: BoostOptions
  activityLabel: string
  /** Goes on to the confirmation of the one that was picked. */
  onChoose: (choice: "promotion" | "topping") => void
}

/**
 * Promoting and topping one under the other, with what each does and how many
 * are left: the same wherever the main organizer with premium is offered them.
 */
export function BoostChoices({ event, options, activityLabel, onChoose }: BoostChoicesProps) {
  const { t } = useTranslation()
  const { promotion, toppings } = options

  if (options.isLoading) {
    return (
      <div className="flex justify-center py-4">
        <Loader
          variant="seats"
          label={t("eventBoost.loading")}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 pb-1">
      {promotion.data !== undefined ? (
        <PromotionChoice
          state={promotion.data}
          isPromoted={event.isPromoted}
          activityLabel={activityLabel}
          onChoose={() => onChoose("promotion")}
        />
      ) : (
        <ChoiceLoadError
          message={t("eventPromotion.loadError")}
          isRetrying={promotion.isFetching}
          onRetry={() => void promotion.refetch()}
        />
      )}
      {toppings.data ? (
        <ToppingChoice
          overview={toppings.data}
          isTopped={event.isTopped}
          onChoose={() => onChoose("topping")}
        />
      ) : (
        <ChoiceLoadError
          message={t("eventTopping.loadError")}
          isRetrying={toppings.isFetching}
          onRetry={() => void toppings.refetch()}
        />
      )}
      {options.isWithoutPremium ? (
        <PremiumButton
          asChild
          hasHint={false}
          className="w-full"
        >
          <Link to={ROUTES.premium}>{t("eventBoost.toPremium")}</Link>
        </PremiumButton>
      ) : null}
    </div>
  )
}
