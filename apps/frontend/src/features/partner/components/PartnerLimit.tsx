import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import type { PartnerAllowance } from "@/features/partner/api/partnerSchemas"
import { BlurredCard } from "@/features/partner/components/PartnerLimit/BlurredCard"

type PartnerLimitProps = {
  allowance: PartnerAllowance
  /** What premium unlocks; the premium feature owns the list. */
  premiumBenefits: ReactNode
  /** Opens the offer of premium, the same sheet as right after the last like. */
  onOpenOffer: () => void
}

/**
 * Limit (#302): today's 20 "Chci hrát spolu" are gone. The deck stops under
 * a blur, with what premium unlocks and the way to it; tomorrow it goes on.
 */
export function PartnerLimit({ allowance, premiumBenefits, onOpenOffer }: PartnerLimitProps) {
  const { t } = useTranslation()

  return (
    <div className="relative">
      <BlurredCard />
      <div className="absolute inset-0 flex items-start justify-center p-3 pt-10">
        <section className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-lg">
          <div className="flex flex-col gap-1">
            <h2 className="typo-h3 text-foreground">
              {t("partners.limit.title", { count: allowance.likesPerDay })}
            </h2>
            <p className="typo-body text-muted-foreground">{t("partners.limit.text")}</p>
          </div>
          {premiumBenefits}
          <PremiumButton
            type="button"
            className="w-full"
            onClick={onOpenOffer}
          >
            {t("partners.limit.cta")}
          </PremiumButton>
        </section>
      </div>
    </div>
  )
}
