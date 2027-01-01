import { useEffect, type RefObject } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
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

import {
  myToppingsQueryOptions,
  ToppingRefusedError,
} from "@/features/event-topping/api/eventToppingRequests"
import { ToppingState } from "@/features/event-topping/components/ToppingSheet/ToppingState"
import { useStartToppingCheckout } from "@/features/event-topping/hooks/useStartToppingCheckout"
import { useTopEvent } from "@/features/event-topping/hooks/useTopEvent"
import { formatDate } from "@/features/event-topping/lib/formatDate"
import { toppingOptionOf } from "@/features/event-topping/lib/toppingOption"

type ToppingSheetProps = {
  readonly event: { id: string; startAt: Date; isTopped: boolean }
  /** The signed-in main organizer; the page opens it for nobody else. */
  readonly userId: string
  readonly isOpen: boolean
  readonly onOpenChange: (isNextOpen: boolean) => void
  /** Back to the choice of what to do for the event. */
  readonly onBack: () => void
  /** The button the person started from gets the focus back. */
  readonly returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * ADR-0037: confirming the topping of an event. The gold header says until when
 * the event goes among the first; the body what topping does and how many
 * toppings the paid month has left. Without premium it says why and leads to
 * it. ADR-0038: with the month's spent, it offers one more for a price, paid at
 * the gateway.
 */
export function ToppingSheet({
  event,
  userId,
  isOpen,
  onOpenChange,
  onBack,
  returnFocusRef,
}: ToppingSheetProps) {
  const { t, i18n } = useTranslation()
  const overview = useQuery({ ...myToppingsQueryOptions(userId), enabled: isOpen })
  const topEvent = useTopEvent(event.id)
  const checkout = useStartToppingCheckout(event.id)
  const allowance = overview.data?.allowance
  const option = overview.data && toppingOptionOf(overview.data.allowance, event.isTopped)
  // Stays busy while the browser leaves for the gateway.
  const isLeaving = checkout.isPending || checkout.isSuccess
  const price = overview.data
    ? formatMoney(overview.data.price.amount, overview.data.price.currency, i18n.resolvedLanguage)
    : ""
  // Whichever was tried last says what went wrong.
  const failure = topEvent.error ?? checkout.error

  // A new attempt starts without the error of the last one.
  const { reset: resetTop } = topEvent
  const { reset: resetCheckout } = checkout
  useEffect(() => {
    if (!isOpen) return
    resetTop()
    resetCheckout()
  }, [isOpen, resetTop, resetCheckout])

  const until = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    day: "numeric",
    month: "numeric",
  }).format(event.startAt)

  const handleTop = () =>
    topEvent.mutate(undefined, {
      onSuccess: () => {
        onOpenChange(false)
        toast.success(t("eventTopping.done"))
      },
    })

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
      title={t("eventTopping.title")}
      premium={
        option === undefined || option === "noPremium"
          ? {}
          : {
              figure: t("eventTopping.until", { date: until }),
              text: t(option === "done" ? "eventTopping.isFirst" : "eventTopping.willBeFirst"),
            }
      }
      footer={
        <div className="flex w-full flex-col gap-2">
          {option === "included" ? (
            <Button
              type="button"
              className="w-full"
              disabled={topEvent.isPending}
              onClick={handleTop}
            >
              {topEvent.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("eventTopping.submit")}
            </Button>
          ) : option === "paid" ? (
            <Button
              type="button"
              className="w-full"
              disabled={isLeaving}
              onClick={() => checkout.mutate()}
            >
              {isLeaving ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("eventTopping.paid.submit", { price })}
            </Button>
          ) : option === "noPremium" ? (
            <PremiumButton
              asChild
              hasHint={false}
              className="w-full"
            >
              <Link to={ROUTES.premium}>{t("eventTopping.toPremium")}</Link>
            </PremiumButton>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={topEvent.isPending || isLeaving}
            onClick={onBack}
          >
            {t("eventBoost.back")}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {failure ? (
          <Alert variant="destructive">
            <AlertDescription>
              {failure instanceof ToppingRefusedError
                ? t(`eventTopping.violations.${failure.violations[0]}`, {
                    date: formatDate(i18n.resolvedLanguage, allowance?.renewsAt),
                  })
                : t(checkout.isError ? "eventTopping.paid.failed" : "eventTopping.failed")}
            </AlertDescription>
          </Alert>
        ) : null}
        {overview.isPending ? (
          <div className="flex justify-center py-4">
            <Loader
              variant="dice"
              label={t("eventTopping.loading")}
            />
          </div>
        ) : overview.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-3">
              {t("eventTopping.loadError")}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => void overview.refetch()}
              >
                {t("eventTopping.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <ToppingState
            allowance={allowance ?? null}
            isTopped={event.isTopped}
            price={price}
          />
        )}
      </div>
    </ResponsiveSheet>
  )
}
