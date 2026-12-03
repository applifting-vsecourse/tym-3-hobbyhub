import { useCallback } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/Seo"

import { useSession } from "@/features/auth/hooks/useSession"
import { PremiumPage } from "@/features/premium/components/PremiumPage"
import { PromotionsOverview } from "@/features/promotion/components/PromotionsOverview"

// #297, ADR-0032: `checkout` is the signed result the payment gateway sends
// the user back with.
const premiumSearchSchema = z.object({
  checkout: z.string().optional(),
})

export const Route = createFileRoute("/_ProtectedPages/premium")({
  component: PremiumRoute,
  validateSearch: premiumSearchSchema,
})

function PremiumRoute() {
  const { t } = useTranslation()
  const { checkout } = Route.useSearch()
  const navigate = Route.useNavigate()
  const dropCheckout = useCallback(() => void navigate({ search: {}, replace: true }), [navigate])
  const { user } = useSession()

  return (
    <>
      <Seo title={t("premium.title")} />
      <PremiumPage
        checkoutResult={checkout}
        onCheckoutHandled={dropCheckout}
        features={user ? <PromotionsOverview userId={user.id} /> : null}
      />
    </>
  )
}
