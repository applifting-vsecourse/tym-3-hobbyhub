import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { BoostChoices } from "@/routes/-boost/BoostChoices"
import { useBoostOptions } from "@/routes/-boost/useBoostOptions"

import { PromotionSheet } from "@/features/event-promotion/components/PromotionSheet"
import { ToppingSheet } from "@/features/event-topping/components/ToppingSheet"
import type { EventDetail } from "@/features/event/api/eventSchemas"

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
  const options = useBoostOptions(event, userId, {
    isEnabled: isChoosing,
    shouldLoadToppings: isToppingOffered,
  })

  // Once the allowance is known, unless there is nothing to offer; then the
  // page drops the offer from the address.
  const [isOfferHandled, setIsOfferHandled] = useState(false)
  if (isToppingOffered && !isOfferHandled && !options.toppings.isPending) {
    setIsOfferHandled(true)
    if (options.isToppingUsable) setStep("topping")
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
        premium={{
          text: options.isLoading || options.hasChoice ? t("eventBoost.pick") : undefined,
        }}
      >
        <BoostChoices
          event={event}
          options={options}
          activityLabel={activityLabel}
          onChoose={setStep}
        />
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
