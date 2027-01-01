import { createFileRoute } from "@tanstack/react-router"

import { LegalLinks } from "@/features/legal/components/LegalLinks"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/legal")({
  component: LegalPage,
})

function LegalPage() {
  return (
    <SettingsGroup group="legal">
      <LegalLinks />
    </SettingsGroup>
  )
}
