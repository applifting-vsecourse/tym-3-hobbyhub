import { useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import { PromotionChoice } from "@/features/event-promotion/components/PromotionChoice"
import { PromotionSheet } from "@/features/event-promotion/components/PromotionSheet"
import { promotionOptionOf } from "@/features/event-promotion/lib/promotionOption"
import { myToppingsQueryOptions } from "@/features/event-topping/api/eventToppingRequests"
import { ToppingChoice } from "@/features/event-topping/components/ToppingChoice"
import { ToppingSheet } from "@/features/event-topping/components/ToppingSheet"
import { toppingOptionOf } from "@/features/event-topping/lib/toppingOption"
import type { EventDetail } from "@/features/event/api/eventSchemas"

import { ChoiceLoadError } from "./BoostEventAction/ChoiceLoadError"

/** The choice of the two, or the confirmation of the one that was picked. */
export type BoostStep = "choice" | "promotion" | "topping"

type BoostEventActionProps = {
  event: Pick<EventDetail, "id" | "title" | "startAt" | "isPromoted" | "isTopped">
  /** The signed-in main organizer with premium; the page shows it to nobody else. */
  userId: string
  activityLabel: string
  /** Open at once, for someone who just paid for premium to use it here. */
  initialStep?: BoostStep | null
  /** Right after the event was created: offers topping once as the page opens. */
  isToppingOffered?: boolean
  /** Called once that offer was handled, to drop it from the address. */
  onToppingOfferShown?: () => void
  /** The event now says it is promoted; the page refreshes it. */
  onPromoted?: () => void
}

const isUsable = (option: string | null) => option === "included" || option === "paid"

/**
 * "Zviditelnit akci" among the organizer's tools: one button for promoting and
 * topping, which used to be two that looked the same. Its sheet says what each
 * does and how many are left, and every pick goes on to its own confirmation.
 */
export function BoostEventAction({
  event,
  userId,
  activityLabel,
  initialStep = null,
  isToppingOffered = false,
  onToppingOfferShown,
  onPromoted,
}: BoostEventActionProps) {
  const { t } = useTranslation()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [step, setStep] = useState<BoostStep | null>(initialStep)
  const isChoosing = step === "choice"
  const promotion = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: isChoosing,
  })
  const toppings = useQuery({
    ...myToppingsQueryOptions(userId),
    enabled: isChoosing || isToppingOffered,
  })
  const promotionOption =
    promotion.data === undefined ? null : promotionOptionOf(promotion.data, event.isPromoted)
  const toppingOption = toppings.data
    ? toppingOptionOf(toppings.data.allowance, event.isTopped)
    : null
  // One loader until both answered for the first time. After that each choice
  // stands on its own: trying one again must not hide the other, usable one.
  const isLoading = !promotion.isFetched || !toppings.isFetched
  const hasChoice = isUsable(toppingOption) || isUsable(promotionOption)
  // Premium ended with the event open. One used for it already needs none.
  const isWithoutPremium = promotionOption === "noPremium" || toppingOption === "noPremium"

  // Once the allowance is known, unless there is nothing to offer; then the
  // page drops the offer from the address.
  const [isOfferHandled, setIsOfferHandled] = useState(false)
  if (isToppingOffered && !isOfferHandled && !toppings.isPending) {
    setIsOfferHandled(true)
    if (isUsable(toppingOption)) setStep("topping")
  }
  useEffect(() => {
    if (isOfferHandled && isToppingOffered) onToppingOfferShown?.()
  }, [isOfferHandled, isToppingOffered, onToppingOfferShown])

  const sheetOf = (own: BoostStep) => ({
    isOpen: step === own,
    onOpenChange: (isNextOpen: boolean) => setStep(isNextOpen ? own : null),
  })

  return (
    <>
      <PremiumButton
        ref={buttonRef}
        type="button"
        surface="dark"
        className="w-full"
        onClick={() => setStep("choice")}
      >
        {t("eventBoost.title")}
      </PremiumButton>
      <ResponsiveSheet
        {...sheetOf("choice")}
        returnFocusRef={buttonRef}
        title={t("eventBoost.title")}
        // With both used there is nothing to pick any more.
        premium={{ text: isLoading || hasChoice ? t("eventBoost.pick") : undefined }}
      >
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loader
              variant="seats"
              label={t("eventBoost.loading")}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-6 pb-1">
            {promotion.data !== undefined ? (
              <PromotionChoice
                state={promotion.data}
                isPromoted={event.isPromoted}
                activityLabel={activityLabel}
                onChoose={() => setStep("promotion")}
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
                onChoose={() => setStep("topping")}
              />
            ) : (
              <ChoiceLoadError
                message={t("eventTopping.loadError")}
                isRetrying={toppings.isFetching}
                onRetry={() => void toppings.refetch()}
              />
            )}
            {isWithoutPremium ? (
              <PremiumButton
                asChild
                hasHint={false}
                className="w-full"
              >
                <Link to={ROUTES.premium}>{t("eventBoost.toPremium")}</Link>
              </PremiumButton>
            ) : null}
          </div>
        )}
      </ResponsiveSheet>
      <PromotionSheet
        {...sheetOf("promotion")}
        returnFocusRef={buttonRef}
        event={event}
        userId={userId}
        onBack={() => setStep("choice")}
        onPromoted={onPromoted}
      />
      <ToppingSheet
        {...sheetOf("topping")}
        returnFocusRef={buttonRef}
        event={event}
        userId={userId}
        onBack={() => setStep("choice")}
      />
    </>
  )
}
