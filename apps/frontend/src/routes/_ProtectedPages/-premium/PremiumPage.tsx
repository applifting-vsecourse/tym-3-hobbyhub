import { useEffect, useRef, useState, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"

import { premiumKeys } from "@/features/premium/api/premiumKeys"
import { checkoutCompletionQueryOptions } from "@/features/premium/api/premiumRequests"
import type { CheckoutOutcome as PaymentOutcome } from "@/features/premium/api/premiumSchemas"
import { CheckoutOutcome } from "@/features/premium/components/checkout/CheckoutOutcome"
import { PaymentHistory } from "@/features/premium/components/membership/PaymentHistory"
import { PremiumSubscription } from "@/features/premium/components/membership/PremiumSubscription"
import type { CancelFacts } from "@/features/premium/components/membership/PremiumSubscription/cancelFacts"

type PremiumPageProps = {
  /** The signed-in user's nickname, for the card. */
  name: string
  /**
   * What the user used of each premium feature this month. Every
   * feature brings its own; shown only with premium.
   */
  usage?: ReactNode
  /** What the window that cancels premium says about this member. */
  cancelFacts?: CancelFacts
  /** The signed result the payment gateway sent the user back with. */
  checkoutResult?: string
  /**
   * Called once the result was handed over and premium is fresh again, to
   * drop it from the address, or to go back to the offer it came from.
   * The outcome is null for a card change and when it could not be told.
   */
  onCheckoutHandled: (outcome: PaymentOutcome | null) => void
}

/**
 * ADR-0032: the user's HobbyHub Premium. The payment gateway sends the
 * user back here with its signed result. It is handed over as the page opens,
 * then dropped from the address, so a reload does not send it again; what
 * came of it stays on the page.
 */
export function PremiumPage({
  name,
  usage,
  cancelFacts,
  checkoutResult,
  onCheckoutHandled,
}: PremiumPageProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // The result the page opened with: dropping it from the address must not
  // drop what came of it.
  const [result] = useState(checkoutResult ?? "")
  const completion = useQuery(checkoutCompletionQueryOptions(result))
  const isSettled = result !== "" && !completion.isPending
  const isDropped = useRef(false)

  const outcome: PaymentOutcome | null =
    completion.data?.purpose === "SUBSCRIPTION"
      ? completion.data.outcome
      : completion.isError
        ? "FAILED"
        : null

  useEffect(() => {
    if (!isSettled || isDropped.current) return
    isDropped.current = true
    // The payment changed the subscription and the history. The page the user
    // goes back to must already know whether they have premium.
    void queryClient
      .invalidateQueries({ queryKey: premiumKeys.all() })
      .then(() => onCheckoutHandled(outcome))
  }, [isSettled, onCheckoutHandled, outcome, queryClient])

  return (
    <section className="mx-auto w-full max-w-column-2xl px-page py-6 md:py-12">
      <BackLink
        to={ROUTES.settings}
        label={t("premium.back")}
      />
      <div className="flex flex-col gap-8">
        {result ? (
          <CheckoutOutcome
            completion={completion.data}
            isError={completion.isError}
          />
        ) : null}
        <PremiumSubscription
          name={name}
          usage={usage}
          cancelFacts={cancelFacts}
        />
        <PaymentHistory />
      </div>
    </section>
  )
}
