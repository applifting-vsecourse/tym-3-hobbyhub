import { useEffect, useRef, useState, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import { checkoutCompletionQueryOptions } from "@/features/premium/api/premiumRequests"
import { CheckoutOutcome } from "@/features/premium/components/CheckoutOutcome"
import { PaymentHistory } from "@/features/premium/components/PaymentHistory"
import { PremiumSubscription } from "@/features/premium/components/PremiumSubscription"

type PremiumPageProps = {
  /** The signed result the payment gateway sent the user back with. */
  checkoutResult?: string
  /** Called once the result was handed over, to drop it from the address. */
  onCheckoutHandled: () => void
  /** What premium gives, between the subscription and the payments (#298: topping). */
  features?: ReactNode
}

/**
 * #297, ADR-0032: the user's HobbyHub Premium. The payment gateway sends the
 * user back here with its signed result. It is handed over as the page opens,
 * then dropped from the address, so a reload does not send it again; what
 * came of it stays on the page.
 */
export function PremiumPage({ checkoutResult, onCheckoutHandled, features }: PremiumPageProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // The result the page opened with: dropping it from the address must not
  // drop what came of it.
  const [result] = useState(checkoutResult ?? "")
  const completion = useQuery(checkoutCompletionQueryOptions(result))
  const isSettled = result !== "" && !completion.isPending
  const isDropped = useRef(false)

  useEffect(() => {
    if (!isSettled || isDropped.current) return
    isDropped.current = true
    // The payment changed the subscription and the history.
    void queryClient.invalidateQueries({ queryKey: premiumKeys.all() })
    onCheckoutHandled()
  }, [isSettled, onCheckoutHandled, queryClient])

  return (
    <section className="mx-auto flex w-full max-w-column-2xl flex-col gap-8 px-page py-6 md:py-12">
      <div className="flex flex-col gap-2">
        <BackLink
          to={ROUTES.settings}
          label={t("premium.back")}
        />
        <h1 className="typo-h1 text-foreground">{t("premium.title")}</h1>
        <p className="typo-body text-muted-foreground">{t("premium.description")}</p>
      </div>
      {result ? (
        <CheckoutOutcome
          completion={completion.data}
          isError={completion.isError}
        />
      ) : null}
      <PremiumSubscription />
      {features}
      <PaymentHistory />
    </section>
  )
}
