import { createFileRoute, Link } from "@tanstack/react-router"
import { ChevronLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"

import { paymentFilterSchema } from "@/features/premium/api/premiumSchemas"
import { PaymentHistory } from "@/features/premium/components/payments/PaymentHistory"

export const Route = createFileRoute("/_ProtectedPages/profile/settings_/payments")({
  component: PaymentsPage,
  validateSearch: paymentFilterSchema,
})

// ADR-0058: every payment of the signed-in user, with the filter in the address.
function PaymentsPage() {
  const { t } = useTranslation()
  const filter = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <>
      <Seo title={t("premium.payments.historyTitle")} />
      <section className="mx-auto flex w-full max-w-column-2xl flex-col gap-6 px-page py-6 md:py-12">
        <div className="flex flex-col">
          <BackLink
            to={ROUTES.premium}
            label={t("premium.payments.back")}
          />
          {/* The header leads to no page of premium, so a computer needs the way back too. */}
          <Button
            asChild
            variant="link"
            className="mb-2 hidden self-start px-0 text-foreground has-[>svg]:px-0 md:inline-flex"
          >
            <Link to={ROUTES.premium}>
              <ChevronLeft aria-hidden />
              {t("premium.payments.back")}
            </Link>
          </Button>
          <h1 className="typo-h1 text-foreground">{t("premium.payments.historyTitle")}</h1>
        </div>
        <PaymentHistory
          filter={filter}
          // Every choice is a step back takes back, the same as the links beside it.
          onFilterChange={(search) => void navigate({ search })}
        />
      </section>
    </>
  )
}
