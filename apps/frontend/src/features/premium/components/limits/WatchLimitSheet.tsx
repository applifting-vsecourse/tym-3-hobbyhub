import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import {
  watchLimitTexts,
  type WatchLimitProps,
} from "@/features/premium/components/limits/watchLimit"
import { FreeSpotOfferSheet } from "@/features/premium/components/offers/FreeSpotOfferSheet"

type WatchLimitSheetProps = Pick<WatchLimitProps, "onSwap"> & {
  /** Null while nothing was refused: the sheet is closed. */
  watched: WatchLimitProps["watched"] | null
  onClose: () => void
}

/**
 * The limit of watched events in a list, where the row the person tapped has
 * no room for `WatchLimitNotice`: the same words and the same two ways out.
 */
export function WatchLimitSheet({ watched, onSwap, onClose }: WatchLimitSheetProps) {
  const { t } = useTranslation()
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  // The last refusal stays, so the sheet animates out with its content.
  const [shown, setShown] = useState(watched ?? [])
  if (watched && watched !== shown) setShown(watched)
  const [only, ...others] = shown
  const { title, text } = watchLimitTexts(t, shown)

  return (
    <>
      <ResponsiveSheet
        isOpen={watched !== null}
        onOpenChange={(isNextOpen) => {
          if (!isNextOpen) onClose()
        }}
        title={title}
        description={text}
        footer={
          <div className="flex w-full flex-col gap-2">
            <PremiumButton
              type="button"
              className="w-full"
              onClick={() => {
                onClose()
                setIsOfferOpen(true)
              }}
            >
              {t("premium.limits.unlimited")}
            </PremiumButton>
            {only && others.length === 0 ? (
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => onSwap(only.id)}
              >
                {t("premium.limits.watch.swap")}
              </Button>
            ) : null}
          </div>
        }
        hasCloseButton
      />
      <FreeSpotOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
      />
    </>
  )
}
