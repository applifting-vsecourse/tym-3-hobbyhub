import type { ReactNode, RefObject } from "react"
import { Link, useLocation } from "@tanstack/react-router"
import { Ban, Loader2, type LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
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
import { BENEFIT_OF_FEATURE, tourAnchor } from "@/features/premium/lib/premiumTour"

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
  /** The title and the figure make one sentence ("Máte vypsané 3 akce ze 3"). */
  isFigureInTitle?: boolean
  /** What the feature does, point by point; left out where `children` say it all. */
  facts?: { icon: LucideIcon; text: string }[]
  /** Above the facts, e.g. what the person has already. */
  children?: ReactNode
  /** What was typed on the page, given back when the user comes back. */
  getDraft?: () => unknown
  /**
   * Right before leaving for the gateway, once the payment is ready, e.g. to stop
   * a form asking about unsaved changes.
   */
  onLeave?: () => void
  /**
   * The button to the payment says what it brings ("Hlídat obě s Premium") and
   * looks like `PremiumButton`; the price stays right above it.
   */
  goldLabel?: string
  /**
   * The offer came on its own, in the middle of something: a way back to it
   * ("Teď ne"), or on for free, in place of the link to the page of premium.
   * It always closes the sheet.
   */
  dismiss?: { label: string; onDismiss?: () => void }
  /** What opened it, where that is outside of it. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * The offer of HobbyHub Premium behind a feature someone without it
 * clicked. One sheet for every feature: only the header and the facts change.
 * "Předplatit" goes straight to the payment and remembers this page, so the
 * user comes back here after paying, to the feature they wanted; the page of
 * premium opens in a new window, at the benefit the offer is about, so this one
 * stays as it is.
 */
export function PremiumOfferSheet({
  isOpen,
  onOpenChange,
  feature,
  title,
  figure,
  text,
  isFigureInTitle,
  facts,
  children,
  getDraft,
  onLeave,
  goldLabel,
  dismiss,
  returnFocusRef,
}: PremiumOfferSheetProps) {
  const { t, i18n } = useTranslation()
  const returnPath = useLocation({ select: (location) => location.href })
  const subscription = useSubscription({ isEnabled: isOpen })
  // Only once the payment is ready: when it cannot start the person stays, and
  // a form on the page must go on asking before what they typed is lost.
  const checkout = useStartCheckout({
    onLeave: () => {
      rememberPremiumReturn({ path: returnPath, feature, draft: getDraft?.() })
      onLeave?.()
    },
  })
  const price = subscription
    ? formatMoney(subscription.price.amount, subscription.price.currency, i18n.resolvedLanguage)
    : null

  const changeOpen = (isNextOpen: boolean) => {
    // Also on closing: someone who stayed because of unsaved changes gets
    // the button back.
    checkout.reset()
    onOpenChange(isNextOpen)
  }

  // Leaving for the gateway takes a moment after the answer comes.
  const isLeaving = checkout.isPending || checkout.isSuccess
  const buy = {
    type: "button",
    className: "w-full",
    disabled: isLeaving,
    onClick: () => checkout.mutate(),
  } as const
  const spinner = isLeaving ? <Loader2 className="size-4 animate-spin" /> : null

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={changeOpen}
      returnFocusRef={returnFocusRef}
      title={title}
      premium={{ figure, text, isFigureInTitle }}
      footer={
        <div className="flex w-full flex-col gap-1">
          {goldLabel ? (
            <PremiumButton
              {...buy}
              hasHint={false}
            >
              {spinner}
              {goldLabel}
            </PremiumButton>
          ) : (
            <Button {...buy}>
              {spinner}
              {price
                ? t("premium.offer.buy", { price })
                : t("premium.featureOffer.subscribeWithoutPrice")}
            </Button>
          )}
          {dismiss ? (
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => {
                changeOpen(false)
                dismiss.onDismiss?.()
              }}
            >
              {dismiss.label}
            </Button>
          ) : (
            <Button
              asChild
              variant="ghost"
              className="w-full"
            >
              <Link
                to={ROUTES.premium}
                hash={tourAnchor(BENEFIT_OF_FEATURE[feature])}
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
        {children}
        {/* True of premium as a whole, so every list of facts ends with it. */}
        {facts ? (
          <PremiumFacts facts={[...facts, { icon: Ban, text: t("premium.benefits.adFree") }]} />
        ) : null}
        <p className="border-t border-border pt-4 typo-small text-muted-foreground">
          {price
            ? t("premium.featureOffer.terms", { price })
            : t("premium.featureOffer.termsWithoutPrice")}
        </p>
      </div>
    </ResponsiveSheet>
  )
}
