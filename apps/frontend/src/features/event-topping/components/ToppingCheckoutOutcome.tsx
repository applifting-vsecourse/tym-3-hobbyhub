import { useEffect, useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircle2, CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { eventsRootKey } from "@/lib/friend-requests"
import { landingKeys } from "@/lib/landing-keys"
import { myEventsKeys } from "@/lib/my-events-keys"
import { cn } from "@/lib/utils"

import { eventToppingKeys } from "@/features/event-topping/api/eventToppingKeys"
import { toppingCheckoutCompletionQueryOptions } from "@/features/event-topping/api/eventToppingRequests"

type ToppingCheckoutOutcomeProps = {
  /** The signed result the gateway sent the user back to the event with, if any. */
  readonly result: string | undefined
  /** Called once it is handed over, to drop it from the address. */
  readonly onHandled: () => void
  readonly className?: string
}

/**
 * #299, ADR-0038: what came of paying for a topping, on the event the user
 * paid for. The result is handed over as the page opens and then dropped from
 * the address, so a reload does not send it again; what came of it stays.
 * The page renders this always, not only while the address holds a result:
 * the result held here is gone with the component (review of #340).
 */
export function ToppingCheckoutOutcome({
  result: given,
  onHandled,
  className,
}: ToppingCheckoutOutcomeProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // Dropping the result from the address must not drop what came of it.
  const [result] = useState(given ?? "")
  const completion = useQuery(toppingCheckoutCompletionQueryOptions(result))
  const isSettled = !completion.isPending
  const isDropped = useRef(false)

  useEffect(() => {
    if (result === "" || !isSettled || isDropped.current) return
    isDropped.current = true
    // A topped event comes first and is marked wherever it is listed.
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: eventsRootKey }),
      queryClient.invalidateQueries({ queryKey: landingKeys.all() }),
      queryClient.invalidateQueries({ queryKey: myEventsKeys.all() }),
      queryClient.invalidateQueries({ queryKey: eventToppingKeys.all() }),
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
        <AlertDescription>{t("eventTopping.paid.outcome.error")}</AlertDescription>
      </Alert>
    )
  }
  if (completion.isPending) {
    return (
      <p
        role="status"
        className={cn("typo-body text-muted-foreground", className)}
      >
        {t("eventTopping.paid.outcome.finishing")}
      </p>
    )
  }

  const { outcome } = completion.data
  return (
    <Alert
      role="status"
      variant={outcome === "FAILED" ? "destructive" : "default"}
      className={className}
    >
      {outcome === "SUCCEEDED" ? <CheckCircle2 aria-hidden /> : <CircleAlert aria-hidden />}
      <AlertDescription>{t(`eventTopping.paid.outcome.${outcome}`)}</AlertDescription>
    </Alert>
  )
}
