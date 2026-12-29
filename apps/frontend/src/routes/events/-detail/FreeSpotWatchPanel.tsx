import { useState } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { FreeSpotWatch } from "@/features/event-interest/components/FreeSpotWatch"
import { FreeSpotOfferSheet } from "@/features/premium/components/offers/FreeSpotOfferSheet"
import { useSubscription } from "@/features/premium/hooks/usePremium"

import type { ToggleOffer } from "./eventDetailRights"

type FreeSpotWatchPanelProps = {
  readonly offer: NonNullable<ToggleOffer>
  /** Where a visitor comes back to after signing in. */
  readonly signInFrom: string
  readonly onToggle: (isWatching: boolean) => void
}

/**
 * "Hlídat volné místo" as the rules offer it; a visitor is sent to sign in.
 * Someone known to be without premium reads one quiet sentence about the head
 * start it gives.
 */
export function FreeSpotWatchPanel({ offer, signInFrom, onToggle }: FreeSpotWatchPanelProps) {
  const { t } = useTranslation()
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const subscription = useSubscription({ isEnabled: offer.kind === "toggle" })
  if (offer.kind === "signIn") return <FreeSpotWatch signInFrom={signInFrom} />

  return (
    <>
      <FreeSpotWatch
        isWatching={offer.isOn}
        onToggle={() => onToggle(!offer.isOn)}
        premiumNote={
          subscription?.isPremium === false ? (
            <p className="typo-small">
              {t("interest.watch.premiumNote")}{" "}
              <Button
                variant="link"
                className="inline h-auto p-0 typo-small text-accent-foreground underline"
                onClick={() => setIsOfferOpen(true)}
              >
                {t("interest.watch.premiumMore")}
              </Button>
            </p>
          ) : undefined
        }
      />
      <FreeSpotOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
      />
    </>
  )
}
