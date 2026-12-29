import { useState } from "react"
import { Bell, BellRing, Timer } from "lucide-react"
import { useTranslation } from "react-i18next"

import { LimitEvents } from "@/features/premium/components/limits/LimitEvents"
import { PremiumOfferSheet } from "@/features/premium/components/offers/PremiumOfferSheet"
import type { LimitEvent } from "@/features/premium/lib/limitEvent"

type WatchLimitSheetProps = {
  /** The events the person watches already; null while nothing was refused: the sheet is closed. */
  watched: LimitEvent[] | null
  /** The event they wanted to watch; watched once they come back with premium. */
  eventId: string | undefined
  onClose: () => void
  /** Watch the new event in place of this one. */
  onSwap: (insteadOf: string) => void
  /** To the watched events; not needed where the sheet lies over them. */
  onShowWatched?: () => void
}

/**
 * The reply to "Hlídat volné místo" when the person watches another event and
 * has no premium: both with premium, or this one in place of the other for
 * free. Someone who watches several, left over from premium, chooses in the
 * list which to give up.
 */
export function WatchLimitSheet({
  watched,
  eventId,
  onClose,
  onSwap,
  onShowWatched,
}: WatchLimitSheetProps) {
  const { t } = useTranslation()
  // The last refusal stays, so the sheet animates out with its content.
  const [shown, setShown] = useState(watched ?? [])
  if (watched && watched !== shown) setShown(watched)
  const [first, ...others] = shown
  const only = others.length === 0 ? first : undefined

  return (
    <PremiumOfferSheet
      isOpen={watched !== null}
      onOpenChange={(isNextOpen) => {
        if (!isNextOpen) onClose()
      }}
      feature="watchMore"
      getDraft={() => eventId}
      title={t("premium.limits.watch.title")}
      figure={t("premium.limits.watch.figure", { count: shown.length })}
      isFigureInTitle
      text={t(only ? "premium.limits.watch.text" : "premium.limits.watch.textMany")}
      facts={[
        { icon: Bell, text: t("premium.offers.watch.facts.unlimited") },
        { icon: Timer, text: t("premium.limits.watch.facts.first") },
      ]}
      goldLabel={t(only ? "premium.limits.watch.watchBoth" : "premium.limits.watch.watchMore")}
      dismiss={
        only
          ? { label: t("premium.limits.watch.swap"), onDismiss: () => onSwap(only.id) }
          : { label: t("premium.limits.watch.showList"), onDismiss: onShowWatched }
      }
    >
      <div className="flex flex-col gap-2">
        <p className="typo-small text-muted-foreground">{t("premium.limits.watch.now")}</p>
        <LimitEvents
          icon={BellRing}
          events={shown}
        />
      </div>
    </PremiumOfferSheet>
  )
}
