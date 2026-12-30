import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppShell } from "@/app/AppShell"
import { Seo } from "@/components/Seo"

import { MockCheckout } from "@/features/premium/components/checkout/MockCheckout"

// ADR-0032: the mock payment gateway's page. A real gateway serves it
// on its own domain and knows nothing of our sign-in: the signed session in
// the address is all it needs.
const checkoutSearchSchema = z.object({
  session: z.string().catch(""),
})

export const Route = createFileRoute("/mock-gateway/checkout")({
  component: MockCheckoutPage,
  validateSearch: checkoutSearchSchema,
})

function MockCheckoutPage() {
  const { t } = useTranslation()
  const { session } = Route.useSearch()

  return (
    <>
      <Seo title={t("premium.gateway.title")} />
      <AppShell className="mx-auto w-full max-w-column-sm px-page py-6 md:py-12">
        <MockCheckout session={session} />
      </AppShell>
    </>
  )
}
