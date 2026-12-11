import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import type { PartnerAllowance } from "@/features/partner/api/partnerSchemas"

type PartnerLimitProps = {
  allowance: PartnerAllowance
  /** What premium unlocks; the premium feature owns the list. */
  premiumBenefits: ReactNode
  /** Opens the offer of premium, the same sheet as right after the last like. */
  onOpenOffer: () => void
}

/** A card-shaped outline, blurred: no one's data stands behind it. */
function BlurredCard() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-xl border border-border bg-card blur-sm"
    >
      <div className="h-32 bg-muted md:h-36" />
      <div className="flex flex-col gap-4 px-5 pb-5">
        <div className="-mt-7 flex items-end gap-3">
          <div className="size-14 rounded-full bg-muted ring-4 ring-card" />
          <div className="flex flex-col gap-2 pb-1">
            <div className="h-4 w-32 rounded-full bg-muted" />
            <div className="h-3 w-24 rounded-full bg-muted" />
          </div>
        </div>
        <div className="h-3 w-full rounded-full bg-muted" />
        <div className="h-3 w-4/5 rounded-full bg-muted" />
        <div className="flex gap-3">
          <div className="size-11 rounded-full bg-muted" />
          <div className="size-11 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  )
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
