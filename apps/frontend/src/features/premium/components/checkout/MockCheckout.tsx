import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { FlaskConical } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { mockCheckoutQueryOptions } from "@/features/premium/api/premiumRequests"
import { CheckoutForm } from "@/features/premium/components/checkout/MockCheckout/CheckoutForm"

/** How long the mock gateway "talks to the bank" before it decides. */
export const BANK_DELAY_MS = 2500

/**
 * ADR-0032: the page of the mock payment gateway, standing in for what
 * a real gateway shows on its own domain. It charges nothing and says so; the
 * user picks a test card, pays or gives up, and goes back to the app with the
 * signed result.
 */
export function MockCheckout({
  session,
  bankDelayMs = BANK_DELAY_MS,
}: {
  session: string
  /** Shorter in tests. */
  bankDelayMs?: number
}) {
  const { t } = useTranslation()
  const query = useQuery({ ...mockCheckoutQueryOptions(session), enabled: session !== "" })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="typo-h1 text-foreground">{t("premium.gateway.title")}</h1>
        <Alert>
          <FlaskConical aria-hidden />
          <AlertTitle>{t("premium.gateway.testTitle")}</AlertTitle>
          <AlertDescription>{t("premium.gateway.testDescription")}</AlertDescription>
        </Alert>
      </div>

      {session === "" || query.isError ? (
        <div className="flex flex-col items-start gap-4">
          <p className="typo-body text-muted-foreground">{t("premium.gateway.notFound")}</p>
          <Button
            asChild
            variant="outline"
          >
            <Link to={ROUTES.premium}>{t("premium.gateway.backToPremium")}</Link>
          </Button>
        </div>
      ) : query.isPending ? (
        <Loader
          variant="dice"
          label={t("premium.gateway.loading")}
        />
      ) : (
        <CheckoutForm
          session={session}
          checkout={query.data}
          bankDelayMs={bankDelayMs}
        />
      )}
    </div>
  )
}
