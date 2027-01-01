import { createFileRoute } from "@tanstack/react-router"

import { AccountDataSection } from "@/features/auth/components/AccountDataSection"
import { DeleteAccountSection } from "@/features/auth/components/DeleteAccountSection"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/data")({
  component: DataPage,
})

// My data to download, and deleting the account, last.
function DataPage() {
  return (
    <SettingsGroup group="data">
      <AccountDataSection />
      <DeleteAccountSection />
    </SettingsGroup>
  )
}
