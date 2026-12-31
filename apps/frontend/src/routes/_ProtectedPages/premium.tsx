import { useCallback, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/Seo"

import { useSession } from "@/features/auth/hooks/useSession"
import { EventPromotionUsage } from "@/features/event-promotion/components/EventPromotionUsage"
import { EventToppingUsage } from "@/features/event-topping/components/EventToppingUsage"
import type { CheckoutOutcome } from "@/features/premium/api/premiumSchemas"
import { PremiumWelcome } from "@/features/premium/components/membership/PremiumWelcome"
import { settlePremiumReturn } from "@/features/premium/lib/premiumReturn"
import { profileQueryOptions } from "@/features/profile/api/profileQueryOptions"

import { PremiumPage } from "./-premium/PremiumPage"
import { useCancelFacts } from "./-premium/useCancelFacts"

// ADR-0032: `checkout` is the signed result the payment gateway sends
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
  // Their own picture in the picture of a gold profile; the initials until then.
  const profile = useQuery(profileQueryOptions()).data
  const { checkout } = Route.useSearch()
  const cancelFacts = useCancelFacts(user?.id ?? "")
  const navigate = Route.useNavigate()
  // Open right after paying, with the feature the person was buying premium for.
  const [welcome, setWelcome] = useState<{ back: ReturnType<typeof settlePremiumReturn> } | null>(
    null,
  )
  // A payment started from the offer behind a feature goes back there;
  // any other drops the result from the address and stays. Becoming a member
  // is celebrated first, and the way back waits for the end of the welcome.
  const handleCheckout = useCallback(
    (outcome: CheckoutOutcome | null) => {
      const back = settlePremiumReturn(outcome)
      const isWelcomed = outcome === "SUCCEEDED"
      if (isWelcomed) setWelcome({ back })
      void navigate(
        back && !isWelcomed ? { href: back.path, replace: true } : { search: {}, replace: true },
      )
    },
    [navigate],
  )
  const leaveWelcome = () => {
    setWelcome(null)
    if (welcome?.back) void navigate({ href: welcome.back.path, replace: true })
  }

  return (
    <>
      <Seo title={t("premium.title")} />
      <PremiumPage
        name={user?.name ?? ""}
        image={profile?.image}
        // Each premium feature adds its own usage here.
        usage={
          user ? (
            <>
              <EventPromotionUsage userId={user.id} />
              <EventToppingUsage userId={user.id} />
            </>
          ) : undefined
        }
        cancelFacts={cancelFacts}
        checkoutResult={checkout}
        onCheckoutHandled={handleCheckout}
      />
      <PremiumWelcome
        isOpen={welcome !== null}
        name={user?.name ?? ""}
        feature={welcome?.back?.feature ?? null}
        onContinue={leaveWelcome}
      />
    </>
  )
}
