import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"

import { CompositionOfferSheet } from "@/features/premium/components/offers/CompositionOfferSheet"

type UnlockCompositionProps = {
  readonly isSignedIn: boolean
  /** Where a visitor comes back to after signing in. */
  readonly signInFrom: string
}

/** The way to the locked composition: the offer of premium, for a visitor after signing in. */
export function UnlockComposition({ isSignedIn, signInFrom }: UnlockCompositionProps) {
  const { t } = useTranslation()
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const label = t("events.detail.stats.locked.unlock")
  if (!isSignedIn) {
    return (
      <PremiumButton
        asChild
        size="sm"
      >
        <Link
          to={ROUTES.login}
          search={{ from: signInFrom }}
        >
          {label}
        </Link>
      </PremiumButton>
    )
  }

  return (
    <>
      <PremiumButton
        type="button"
        size="sm"
        onClick={() => setIsOfferOpen(true)}
      >
        {label}
      </PremiumButton>
      <CompositionOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
      />
    </>
  )
}
