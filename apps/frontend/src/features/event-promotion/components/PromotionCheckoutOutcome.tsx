import { useEffect, useRef } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { CheckCircle2, CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { eventsRootKey } from "@/lib/friend-requests"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import { promotionCheckoutCompletionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import type { PromotionCheckoutCompletion } from "@/features/event-promotion/api/eventPromotionSchemas"

type PromotionCheckoutOutcomeProps = {
  /** The signed result the gateway sent the user back to the event with. */
  readonly result: string
  /** Called once it is handed over, to drop it from the address. */
  readonly onHandled: () => void
}

const succeededText = (t: TFunction, recipients: PromotionCheckoutCompletion["recipients"]) =>
  recipients?.size === "COUNTED"
    ? t("eventPromotion.paid.outcome.succeededCounted", { count: recipients.count })
    : recipients?.size === "FEW"
      ? t("eventPromotion.paid.outcome.succeededFew")
      : t("eventPromotion.paid.outcome.SUCCEEDED")

/**
 * #334, ADR-0040: what came of paying for a promotion, on the event the user
 * paid for. The result is handed over as the page opens and then dropped from
 * the address, so a reload does not send it again; the page keeps the result
 * itself, so what came of it stays.
 */
export function PromotionCheckoutOutcome({ result, onHandled }: PromotionCheckoutOutcomeProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const completion = useQuery(promotionCheckoutCompletionQueryOptions(result))
  const isSettled = !completion.isPending
  const isDropped = useRef(false)

  useEffect(() => {
    if (!isSettled || isDropped.current) return
    isDropped.current = true
    // A promoted event is labelled wherever it is listed, and the limits moved.
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: eventsRootKey }),
      queryClient.invalidateQueries({ queryKey: eventPromotionKeys.all() }),
    ])
    onHandled()
  }, [isSettled, onHandled, queryClient])

  if (completion.isError) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertDescription>{t("eventPromotion.paid.outcome.error")}</AlertDescription>
      </Alert>
    )
  }
  if (completion.isPending) {
    return (
      <p
        role="status"
        className="typo-body text-muted-foreground"
      >
        {t("eventPromotion.paid.outcome.finishing")}
      </p>
    )
  }

  const { outcome, recipients } = completion.data
  return (
    <Alert
      role="status"
      variant={outcome === "FAILED" ? "destructive" : "default"}
    >
      {outcome === "SUCCEEDED" ? <CheckCircle2 aria-hidden /> : <CircleAlert aria-hidden />}
      <AlertDescription>
        {outcome === "SUCCEEDED"
          ? succeededText(t, recipients)
          : t(`eventPromotion.paid.outcome.${outcome}`)}
      </AlertDescription>
    </Alert>
  )
}
