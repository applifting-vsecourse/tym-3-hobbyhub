import { CheckCircle2, CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { z } from "zod"

import { Alert, AlertDescription } from "@/components/ui/alert"

import type { completeCheckoutSchema } from "@/features/premium/api/premiumSchemas"

type CheckoutOutcomeProps = {
  /** How the gateway decided; undefined while it is being handed over. */
  completion: z.infer<typeof completeCheckoutSchema> | undefined
  isError: boolean
}

/** #297: what came of the payment or card verification the user just made. */
export function CheckoutOutcome({ completion, isError }: CheckoutOutcomeProps) {
  const { t, i18n } = useTranslation()

  if (isError) {
    return (
      <Alert variant="destructive">
        <CircleAlert aria-hidden />
        <AlertDescription>{t("premium.outcome.error")}</AlertDescription>
      </Alert>
    )
  }
  if (!completion) {
    return (
      <p
        role="status"
        className="typo-body text-muted-foreground"
      >
        {t("premium.outcome.finishing")}
      </p>
    )
  }

  const { outcome, purpose, subscription } = completion
  const isCardChange = purpose === "CARD_CHANGE"
  if (outcome === "SUCCEEDED") {
    const date = subscription.currentPeriodEnd
      ? new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(
          subscription.currentPeriodEnd,
        )
      : ""
    return (
      <Alert role="status">
        <CheckCircle2 aria-hidden />
        <AlertDescription>
          {isCardChange
            ? t("premium.outcome.cardChanged", { last4: subscription.cardLast4 ?? "" })
            : t("premium.outcome.succeeded", { date })}
        </AlertDescription>
      </Alert>
    )
  }
  if (outcome === "REFUNDED") {
    return (
      <Alert role="status">
        <CircleAlert aria-hidden />
        <AlertDescription>{t("premium.outcome.refunded")}</AlertDescription>
      </Alert>
    )
  }
  const message =
    outcome === "FAILED"
      ? isCardChange
        ? "premium.outcome.cardFailed"
        : "premium.outcome.failed"
      : isCardChange
        ? "premium.outcome.cardCancelled"
        : "premium.outcome.cancelled"
  return (
    <Alert
      role="status"
      variant={outcome === "FAILED" ? "destructive" : "default"}
    >
      <CircleAlert aria-hidden />
      <AlertDescription>{t(message)}</AlertDescription>
    </Alert>
  )
}
