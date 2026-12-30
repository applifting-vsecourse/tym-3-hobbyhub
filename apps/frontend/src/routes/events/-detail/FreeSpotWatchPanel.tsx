import { useEffect, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { FreeSpotWatch } from "@/features/event-interest/components/FreeSpotWatch"
import { WatchLimitSheet } from "@/features/premium/components/limits/WatchLimitSheet"
import { FreeSpotOfferSheet } from "@/features/premium/components/offers/FreeSpotOfferSheet"
import { useSubscription } from "@/features/premium/hooks/usePremium"

import type { ToggleOffer } from "./eventDetailRights"
import type { useFreeSpotWatching } from "./useFreeSpotWatching"

type FreeSpotWatchPanelProps = {
  readonly eventId: string
  readonly offer: NonNullable<ToggleOffer>
  /** Where a visitor comes back to after signing in. */
  readonly signInFrom: string
  readonly watching: ReturnType<typeof useFreeSpotWatching>
  /**
   * Set right after paying to watch this event beside another one: the watching
   * then goes on by itself. Called when it does, so it happens once.
   */
  readonly onPaidWatchingTaken: (() => void) | undefined
}

/**
 * "Hlídat volné místo" as the rules offer it; a visitor is sent to sign in.
 * Someone known to be without premium reads one quiet sentence about the head
 * start it gives; who watches another event already gets a window with the
 * ways on.
 */
export function FreeSpotWatchPanel({
  eventId,
  offer,
  signInFrom,
  watching,
  onPaidWatchingTaken,
}: FreeSpotWatchPanelProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const subscription = useSubscription({ isEnabled: offer.kind === "toggle" })

  const { setWatching } = watching
  const isOn = offer.kind === "toggle" ? offer.isOn : null
  useEffect(() => {
    if (!onPaidWatchingTaken || isOn === null) return
    // Taken even when it is on already: whoever turns it off afterwards means it.
    onPaidWatchingTaken()
    if (!isOn) setWatching(true)
  }, [onPaidWatchingTaken, isOn, setWatching])

  if (offer.kind === "signIn") return <FreeSpotWatch signInFrom={signInFrom} />

  return (
    <>
      <FreeSpotWatch
        isWatching={offer.isOn}
        onToggle={() => setWatching(!offer.isOn)}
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
      <WatchLimitSheet
        watched={watching.watchedElsewhere}
        eventId={eventId}
        onClose={watching.dismissLimit}
        onSwap={watching.watchInsteadOf}
        onShowWatched={() => void navigate({ to: ROUTES.myEvents, search: { tab: "interested" } })}
      />
    </>
  )
}
