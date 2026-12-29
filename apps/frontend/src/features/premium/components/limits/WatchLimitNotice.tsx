import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { PremiumNotice } from "@/components/hobbyhub/premium/PremiumNotice"
import { Button } from "@/components/ui/button"

import {
  watchLimitTexts,
  type WatchLimitProps,
} from "@/features/premium/components/limits/watchLimit"
import { FreeSpotOfferSheet } from "@/features/premium/components/offers/FreeSpotOfferSheet"

/**
 * The reply to "Hlídat volné místo" when the person watches another event and
 * has no premium: more at once, or this one in place of the other. Someone who
 * watches several, left over from premium, is sent to the list to choose.
 */
export function WatchLimitNotice({ watched, onSwap }: WatchLimitProps) {
  const { t } = useTranslation()
  const [isOfferOpen, setIsOfferOpen] = useState(false)
  const [only, ...others] = watched

  return (
    <>
      <PremiumNotice
        {...watchLimitTexts(t, watched)}
        isReply
        action={
          <div className="flex flex-wrap items-center gap-2">
            <PremiumButton
              type="button"
              size="sm"
              onClick={() => setIsOfferOpen(true)}
            >
              {t("premium.limits.unlimited")}
            </PremiumButton>
            {only && others.length === 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="max-md:h-11"
                onClick={() => onSwap(only.id)}
              >
                {t("premium.limits.watch.swap")}
              </Button>
            ) : (
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="max-md:h-11"
              >
                <Link
                  to={ROUTES.myEvents}
                  search={{ tab: "interested" }}
                >
                  {t("premium.limits.watch.showList")}
                </Link>
              </Button>
            )}
          </div>
        }
      />
      <FreeSpotOfferSheet
        isOpen={isOfferOpen}
        onOpenChange={setIsOfferOpen}
      />
    </>
  )
}
