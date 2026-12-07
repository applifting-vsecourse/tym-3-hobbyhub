import { useCallback } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/Seo"

import { useSession } from "@/features/auth/hooks/useSession"
import { EventPromotionUsage } from "@/features/event-promotion/components/EventPromotionUsage"
import { EventToppingUsage } from "@/features/event-topping/components/EventToppingUsage"
import type { CheckoutOutcome } from "@/features/premium/api/premiumSchemas"
import { PremiumPage } from "@/features/premium/components/PremiumPage"
import { settlePremiumReturn } from "@/features/premium/lib/premiumReturn"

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
  // #303: a payment started from the offer behind a feature goes back there;
  // any other drops the result from the address and stays.
  const handleCheckout = useCallback(
    (outcome: CheckoutOutcome | null) => {
      const back = settlePremiumReturn(outcome)
      void navigate(back ? { href: back, replace: true } : { search: {}, replace: true })
    },
    [navigate],
  )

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
        onCheckoutHandled={handleCheckout}
      />
    </>
  )
}
