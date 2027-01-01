import { createFileRoute } from "@tanstack/react-router"

import { paymentFilterSchema } from "@/features/premium/api/premiumSchemas"
import { PaymentsOverview } from "@/features/premium/components/payments/PaymentsOverview"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/payments")({
  component: PaymentsPage,
  validateSearch: paymentFilterSchema,
})

// ADR-0058: every payment of the signed-in user, with the filter in the address.
function PaymentsPage() {
  const filter = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <SettingsGroup group="payments">
      <PaymentsOverview
        filter={filter}
        // Every choice is a step back takes back, the same as the links beside it.
        onFilterChange={(search) => void navigate({ search })}
      />
    </SettingsGroup>
  )
}
