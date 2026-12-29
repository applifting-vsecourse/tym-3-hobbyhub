import { Link, useLocation } from "@tanstack/react-router"
import { Ban, Loader2, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumFacts } from "@/components/hobbyhub/premium/PremiumFacts"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import { useStartCheckout, useSubscription } from "@/features/premium/hooks/usePremium"
import {
  rememberPremiumReturn,
  type PremiumOfferFeature,
} from "@/features/premium/lib/premiumReturn"

type PremiumOfferSheetProps = {
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** Which feature is offered; the page it opened on picks it up after paying. */
  feature: PremiumOfferFeature
  /** The feature's name, the title of the gold header. */
  title: string
  /** The one fact that matters most, big in the header, and the line under it. */
  figure: string
  text: string
  /** What the feature does, point by point. */
  facts: { icon: LucideIcon; text: string }[]
  /** What was typed on the page, given back when the user comes back. */
  getDraft?: () => unknown
  /** Right before leaving for the gateway, e.g. to stop a form asking about unsaved changes. */
  onLeave?: () => void
  /**
   * The offer came on its own, in the middle of something: a way back to it
   * ("Teď ne") in place of the link to the page of premium.
   */
  dismissLabel?: string
}

/**
 * The offer of HobbyHub Premium behind a feature someone without it
 * clicked. One sheet for every feature: only the header and the facts change.
 * "Předplatit" goes straight to the payment and remembers this page, so the
 * user comes back here after paying, to the feature they wanted; the page of
 * premium opens in a new window, so this one stays as it is.
 */
export function PremiumOfferSheet({
  isOpen,
  onOpenChange,
  feature,
  title,
  figure,
  text,
  facts,
  getDraft,
  onLeave,
  dismissLabel,
}: PremiumOfferSheetProps) {
  const { t, i18n } = useTranslation()
  const returnPath = useLocation({ select: (location) => location.href })
  const subscription = useSubscription({ isEnabled: isOpen })
  const checkout = useStartCheckout()
  const price = subscription
    ? formatMoney(subscription.price.amount, subscription.price.currency, i18n.resolvedLanguage)
    : null

  const subscribe = () => {
    rememberPremiumReturn({ path: returnPath, feature, draft: getDraft?.() })
    onLeave?.()
    checkout.mutate()
  }

  const changeOpen = (isNextOpen: boolean) => {
    // Also on closing: someone who stayed because of unsaved changes gets
    // the button back.
    checkout.reset()
    onOpenChange(isNextOpen)
  }

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={changeOpen}
      title={title}
      premium={{ figure, text }}
      footer={
        <div className="flex w-full flex-col gap-1">
          <Button
            type="button"
            className="w-full"
            // Leaving for the gateway takes a moment after the answer comes.
            disabled={checkout.isPending || checkout.isSuccess}
            onClick={subscribe}
          >
            {checkout.isPending || checkout.isSuccess ? (
              <Loader2 className="size-4 animate-spin" />
            ) : null}
            {price
              ? t("premium.offer.buy", { price })
              : t("premium.featureOffer.subscribeWithoutPrice")}
          </Button>
          {dismissLabel ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => changeOpen(false)}
            >
              {dismissLabel}
            </Button>
          ) : (
            <Button
              asChild
              variant="ghost"
              className="w-full"
            >
              <Link
                to={ROUTES.premium}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("premium.featureOffer.more")}
                <span className="sr-only"> {t("common.newWindow")}</span>
              </Link>
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {checkout.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{t("premium.offer.startFailed")}</AlertDescription>
          </Alert>
        ) : null}
        {/* True of premium as a whole, so every offer ends with it. */}
        <PremiumFacts facts={[...facts, { icon: Ban, text: t("premium.benefits.adFree") }]} />
        <p className="border-t border-border pt-4 typo-small text-muted-foreground">
          {price
            ? t("premium.featureOffer.terms", { price })
            : t("premium.featureOffer.termsWithoutPrice")}
        </p>
      </div>
    </ResponsiveSheet>
  )
}
