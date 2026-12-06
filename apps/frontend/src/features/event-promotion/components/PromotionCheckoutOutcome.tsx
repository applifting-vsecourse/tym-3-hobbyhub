import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { CheckCircle2, CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { eventsRootKey } from "@/lib/friend-requests"
import { cn } from "@/lib/utils"

import { eventPromotionKeys } from "@/features/event-promotion/api/eventPromotionKeys"
import { promotionCheckoutCompletionQueryOptions } from "@/features/event-promotion/api/eventPromotionRequests"
import type { PromotionCheckoutCompletion } from "@/features/event-promotion/api/eventPromotionSchemas"

type PromotionCheckoutOutcomeProps = {
  /** The signed result the gateway sent the user back to the event with, if any. */
  readonly result: string | undefined
  /** Called once it is handed over, to drop it from the address. */
  readonly onHandled: () => void
  readonly className?: string
}

const succeededText = (t: TFunction, recipients: PromotionCheckoutCompletion["recipients"]) =>
  recipients?.size === "COUNTED"
    ? t("eventPromotion.paid.outcome.succeededCounted", { count: recipients.count })
    : recipients?.size === "FEW"
      ? t("eventPromotion.paid.outcome.succeededFew")
      : t("eventPromotion.paid.outcome.SUCCEEDED")

/**
 * #334, ADR-0043: what came of paying for a promotion, on the event the user
 * paid for. The result is handed over as the page opens and then dropped from
 * the address, so a reload does not send it again; what came of it stays.
 * Like `ToppingCheckoutOutcome`, it holds the result itself, so the page
 * renders it always, not only while the address holds a result.
 */
export function PromotionCheckoutOutcome({
  result: given,
  onHandled,
  className,
}: PromotionCheckoutOutcomeProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // Dropping the result from the address must not drop what came of it.
  const [result] = useState(given ?? "")
  const completion = useQuery(promotionCheckoutCompletionQueryOptions(result))
  const isSettled = !completion.isPending
  const isDropped = useRef(false)

  useEffect(() => {
    if (result === "" || !isSettled || isDropped.current) return
    isDropped.current = true
    // A promoted event is labelled wherever it is listed, and the limits moved.
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: eventsRootKey }),
      queryClient.invalidateQueries({ queryKey: eventPromotionKeys.all() }),
    ])
    onHandled()
  }, [result, isSettled, onHandled, queryClient])

  if (result === "") return null
  if (completion.isError) {
    return (
      <Alert
        variant="destructive"
        className={className}
      >
        <CircleAlert aria-hidden />
        <AlertDescription>{t("eventPromotion.paid.outcome.error")}</AlertDescription>
      </Alert>
    )
  }
  if (completion.isPending) {
    return (
      <p
        role="status"
        className={cn("typo-body text-muted-foreground", className)}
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
      className={className}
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
