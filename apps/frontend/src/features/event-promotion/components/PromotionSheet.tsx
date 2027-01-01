import { useEffect, type RefObject } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import type { EventPromotionState } from "@/features/event-promotion/api/eventPromotionSchemas"
import { PaidSummary } from "@/features/event-promotion/components/PromotionSheet/PaidSummary"
import { PromotionState } from "@/features/event-promotion/components/PromotionSheet/PromotionState"
import { usePromoteEvent } from "@/features/event-promotion/hooks/usePromoteEvent"
import { useStartPromotionCheckout } from "@/features/event-promotion/hooks/useStartPromotionCheckout"
import { promotionOptionOf } from "@/features/event-promotion/lib/promotionOption"

/** An e-mail may wait in the queue this long when the day's limit is used up. */
const LATE_EMAIL_MS = 24 * 60 * 60 * 1000

type PromotionSheetProps = {
  event: { id: string; title: string; startAt: Date }
  userId: string
  isOpen: boolean
  onOpenChange: (isNextOpen: boolean) => void
  /** Back to the choice of what to do for the event. */
  onBack: () => void
  /** The event now says it is promoted; the page refreshes it. */
  onPromoted?: () => void
  /** The button the person started from gets the focus back. */
  returnFocusRef?: RefObject<HTMLElement | null>
  /** Injectable so "soon" is stable in tests. */
  now?: Date
}

/**
 * ADR-0034: confirming the promotion of an event. It says how many people it
 * reaches and how many promotions are left; nothing is used before the button.
 * The page opens it only for the main organizer with premium; the server checks
 * both again. ADR-0043: once the month's are used, it sums up the payment for
 * one more before it leaves for the gateway.
 */
export function PromotionSheet({
  event,
  userId,
  isOpen,
  onOpenChange,
  onBack,
  onPromoted,
  returnFocusRef,
  now = new Date(),
}: PromotionSheetProps) {
  const { t, i18n } = useTranslation()
  const stateQuery = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: isOpen,
  })
  const promote = usePromoteEvent(event.id, userId)
  const checkout = useStartPromotionCheckout(event.id)
  const state = stateQuery.data
  const option = state === undefined ? undefined : promotionOptionOf(state)
  const isSummary = option === "paid"
  // Stays busy while the browser leaves for the gateway.
  const isLeaving = checkout.isPending || checkout.isSuccess
  const price = state
    ? formatMoney(state.paid.price.amount, state.paid.price.currency, i18n.resolvedLanguage)
    : ""

  // A new attempt starts without the error of the last one.
  const { reset: resetPromote } = promote
  const { reset: resetCheckout } = checkout
  useEffect(() => {
    if (!isOpen) return
    resetPromote()
    resetCheckout()
  }, [isOpen, resetPromote, resetCheckout])

  const handlePromote = () =>
    promote.mutate(undefined, {
      onSuccess: () => {
        toast.success(t("eventPromotion.done"))
        onPromoted?.()
      },
    })

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
      title={t(isSummary ? "eventPromotion.paid.summary.title" : "eventPromotion.title")}
      premium={
        !state
          ? {}
          : isSummary
            ? { figure: price, text: t("eventPromotion.paid.summary.figureText") }
            : reachOf(t, state)
      }
      footer={
        <div className="flex w-full flex-col gap-2">
          {option === "included" ? (
            <Button
              type="button"
              className="w-full"
              disabled={promote.isPending}
              onClick={handlePromote}
            >
              {promote.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("eventPromotion.submit")}
            </Button>
          ) : isSummary ? (
            <Button
              type="button"
              className="w-full"
              disabled={isLeaving}
              onClick={() => checkout.mutate()}
            >
              {isLeaving ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("eventPromotion.paid.summary.submit", { price })}
            </Button>
          ) : option === "noPremium" ? (
            <PremiumButton
              asChild
              hasHint={false}
              className="w-full"
            >
              <Link to={ROUTES.premium}>{t("eventBoost.toPremium")}</Link>
            </PremiumButton>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={promote.isPending || isLeaving}
            onClick={onBack}
          >
            {t("eventBoost.back")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Without premium another try would not help; the reason below says so. */}
        {promote.isError && option !== "noPremium" ? (
          <Alert variant="destructive">
            <AlertDescription>{t("eventPromotion.failed")}</AlertDescription>
          </Alert>
        ) : null}
        {checkout.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{t("eventPromotion.paid.failed")}</AlertDescription>
          </Alert>
        ) : null}
        {state ? (
          isSummary ? (
            <PaidSummary
              event={event}
              state={state}
            />
          ) : (
            <PromotionState
              state={state}
              isSoon={event.startAt.getTime() - now.getTime() < LATE_EMAIL_MS}
            />
          )
        ) : state === null ? (
          <p className="typo-body text-foreground">{t("eventPromotion.noPremium")}</p>
        ) : stateQuery.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-3">
              {t("eventPromotion.loadError")}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => void stateQuery.refetch()}
              >
                {t("eventPromotion.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="flex justify-center py-4">
            <Loader
              variant="seats"
              label={t("eventPromotion.loading")}
            />
          </div>
        )}
      </div>
    </ResponsiveSheet>
  )
}

/** Whom the promotion reaches, as the organizer may know it. */
function reachFigure(t: TFunction, state: EventPromotionState): string {
  return state.recipients.size === "COUNTED"
    ? String(state.recipients.count)
    : t("eventPromotion.fewerThanFive")
}

/**
 * The big fact of the gold header: whom the promotion will reach, or did.
 * Nothing when the event cannot be promoted: the reason below says it all.
 */
function reachOf(t: TFunction, state: EventPromotionState): { figure?: string; text?: string } {
  const { promotedAt, violations } = state
  if (!promotedAt && violations.length > 0) return {}
  return {
    figure: reachFigure(t, state),
    text: t(promotedAt ? "eventPromotion.reached" : "eventPromotion.willReach"),
  }
}
