import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumNotice } from "@/components/hobbyhub/premium/PremiumNotice"
import { calendarDaysUntil } from "@/lib/calendarDays"

import { PromotionOfferSheet } from "@/features/premium/components/offers/PromotionOfferSheet"
import { useDismissPremiumTeaser } from "@/features/premium/hooks/usePremium"

type MissingPlayersTeaserProps = {
  /** How many people the event needs to reach its minimum. */
  missing: number
  startAt: Date
  now: Date
}

/**
 * Under the roster of one's own event that starts soon and is still missing
 * people, for a main organizer without premium: the one moment inviting people
 * around is worth offering. Closed, it stays away for a week together with the
 * other offers of premium; the button among the tools stays.
 */
export function MissingPlayersTeaser({ missing, startAt, now }: MissingPlayersTeaserProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const dismiss = useDismissPremiumTeaser()
  const days = calendarDaysUntil(startAt, now)
  const start =
    days <= 0
      ? t("eventPromotion.teaser.startsToday")
      : days === 1
        ? t("eventPromotion.teaser.startsTomorrow")
        : t("eventPromotion.teaser.startsIn", { count: days })

  return (
    <>
      <PremiumNotice
        title={t("eventPromotion.teaser.title", { start, count: missing })}
        text={t("eventPromotion.teaser.text")}
        action={
          <PremiumButton
            type="button"
            size="sm"
            onClick={() => setIsOpen(true)}
          >
            {t("eventPromotion.teaser.action")}
          </PremiumButton>
        }
        dismiss={{
          label: t("premium.hideOffers"),
          onDismiss: () => dismiss.mutate(),
          isPending: dismiss.isPending,
        }}
      />
      <PromotionOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}
