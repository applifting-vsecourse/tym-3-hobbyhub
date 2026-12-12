import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Loader } from "@/components/hobbyhub/Loader"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { formatMoney } from "@/lib/formatMoney"

import { eventPromotionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import type { EventPromotionState } from "@/features/event-promotion/api/eventPromotionSchemas"
import { PaidOffer } from "@/features/event-promotion/components/PromoteEventAction/PaidOffer"
import { PaidSummary } from "@/features/event-promotion/components/PromoteEventAction/PaidSummary"
import type { PromoteEventActionProps } from "@/features/event-promotion/components/PromoteEventAction/promoteEventActionProps"
import { PromotionState } from "@/features/event-promotion/components/PromoteEventAction/PromotionState"
import { usePromoteEvent } from "@/features/event-promotion/hooks/usePromoteEvent"
import { useStartPromotionCheckout } from "@/features/event-promotion/hooks/useStartPromotionCheckout"

/** An e-mail may wait in the queue this long when the day's limit is used up. */
const LATE_EMAIL_MS = 24 * 60 * 60 * 1000

/** #334: the two steps of buying one more promotion, once the month's are used. */
type PaidStep = "offer" | "summary"

/**
 * #300, ADR-0034: "Propagovat akci" among the organizer's tools, and the sheet
 * that says how many people it reaches and how many promotions are left before
 * it is confirmed. The page shows it only to the main organizer with premium;
 * the server checks both again. #334, ADR-0043: once the month's are used,
 * the sheet offers one more for a price, then sums the payment up before it
 * leaves for the gateway.
 */
export function PromoteEventAction({
  event,
  userId,
  surface,
  onPromoted,
  now = new Date(),
  isInitiallyOpen = false,
}: PromoteEventActionProps) {
  const { t, i18n } = useTranslation()
  const [isOpen, setIsOpen] = useState(isInitiallyOpen)
  const [paidStep, setPaidStep] = useState<PaidStep>("offer")
  const stateQuery = useQuery({
    ...eventPromotionQueryOptions(event.id, userId),
    enabled: isOpen,
  })
  const promote = usePromoteEvent(event.id, userId)
  const checkout = useStartPromotionCheckout(event.id)
  const state = stateQuery.data
  const canPromote = state?.violations.length === 0
  // The included ones are used, and one more can be bought for this event.
  const isPaidOffer =
    state !== undefined &&
    !canPromote &&
    state.promotedAt === null &&
    state.paid.violations.length === 0
  const isSummary = isPaidOffer && paidStep === "summary"
  const price = state
    ? formatMoney(state.paid.price.amount, state.paid.price.currency, i18n.resolvedLanguage)
    : ""

  const handlePromote = () =>
    promote.mutate(undefined, {
      onSuccess: () => {
        toast.success(t("eventPromotion.done"))
        onPromoted?.()
      },
    })

  return (
    <>
      <PremiumButton
        type="button"
        surface={surface}
        className="w-full"
        onClick={() => {
          promote.reset()
          checkout.reset()
          setPaidStep("offer")
          setIsOpen(true)
        }}
      >
        {t(event.isPromoted ? "eventPromotion.openPromoted" : "eventPromotion.open")}
      </PremiumButton>
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t(isSummary ? "eventPromotion.paid.summary.title" : "eventPromotion.title")}
        premium={
          !state
            ? {}
            : isSummary
              ? { figure: price, text: t("eventPromotion.paid.summary.figureText") }
              : isPaidOffer
                ? { figure: reachFigure(t, state), text: t("eventPromotion.paid.willReach") }
                : reachOf(t, state)
        }
        footer={
          canPromote ? (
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
            <div className="flex w-full flex-col gap-2">
              <Button
                type="button"
                className="w-full"
                // Stays busy while the browser leaves for the gateway.
                disabled={checkout.isPending || checkout.isSuccess}
                onClick={() => checkout.mutate()}
              >
                {checkout.isPending || checkout.isSuccess ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                {t("eventPromotion.paid.summary.submit", { price })}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  checkout.reset()
                  setPaidStep("offer")
                }}
              >
                {t("eventPromotion.paid.back")}
              </Button>
            </div>
          ) : isPaidOffer ? (
            <div className="flex w-full flex-col gap-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => setPaidStep("summary")}
              >
                {t("eventPromotion.paid.continue")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => setIsOpen(false)}
              >
                {t("eventPromotion.paid.wait")}
              </Button>
            </div>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {promote.isError ? (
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
            ) : isPaidOffer ? (
              <PaidOffer
                state={state}
                price={price}
              />
            ) : (
              <PromotionState
                state={state}
                isSoon={event.startAt.getTime() - now.getTime() < LATE_EMAIL_MS}
              />
            )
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
    </>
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
