import { useCallback } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/Seo"

import { useSession } from "@/features/auth/hooks/useSession"
import { EventPromotionUsage } from "@/features/event-promotion/components/EventPromotionUsage"
import { EventToppingUsage } from "@/features/event-topping/components/EventToppingUsage"
import { PremiumPage } from "@/features/premium/components/PremiumPage"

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
  const { user } = useSession()
  const { checkout } = Route.useSearch()
  const navigate = Route.useNavigate()
  const dropCheckout = useCallback(() => void navigate({ search: {}, replace: true }), [navigate])

  return (
    <>
      <Seo title={t("premium.title")} />
      <PremiumPage
        name={user?.name ?? ""}
        // Each premium feature adds its own usage here.
        usage={
          user ? (
            <>
              <EventPromotionUsage userId={user.id} />
              <EventToppingUsage userId={user.id} />
            </>
          ) : undefined
        }
        checkoutResult={checkout}
        onCheckoutHandled={dropCheckout}
      />
    </>
  )
}
