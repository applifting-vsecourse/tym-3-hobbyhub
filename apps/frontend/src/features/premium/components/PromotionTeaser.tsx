import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PremiumNotice } from "@/components/hobbyhub/premium/PremiumNotice"
import { Button } from "@/components/ui/button"

import { PromotionOfferSheet } from "@/features/premium/components/PromotionOfferSheet"
import { useDismissPremiumTeaser } from "@/features/premium/hooks/usePremium"

/**
 * #303, ADR-0041: the quiet card under the roster of one's own upcoming event,
 * for a main organizer without premium. Closed, it stays away from every
 * event for a week, on every device; the button among the tools stays.
 */
export function PromotionTeaser() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const dismiss = useDismissPremiumTeaser()

  return (
    <>
      <PremiumNotice
        title={t("eventPromotion.teaser.title")}
        text={t("eventPromotion.teaser.text")}
        action={
          <Button
            type="button"
            variant="link"
            className="h-auto p-0"
            onClick={() => setIsOpen(true)}
          >
            {t("eventPromotion.teaser.action")}
          </Button>
        }
        dismissLabel={t("eventPromotion.teaser.dismiss")}
        isDismissing={dismiss.isPending}
        onDismiss={() => dismiss.mutate()}
      />
      <PromotionOfferSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}
