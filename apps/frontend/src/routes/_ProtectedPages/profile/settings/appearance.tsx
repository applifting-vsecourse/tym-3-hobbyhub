import { createFileRoute } from "@tanstack/react-router"

import { SettingsGroup } from "@/features/settings/components/SettingsGroup"
import { ThemeForm } from "@/features/settings/components/ThemeForm"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/appearance")({
  component: AppearancePage,
})

function AppearancePage() {
  return (
    <SettingsGroup group="appearance">
      <ThemeForm />
    </SettingsGroup>
  )
}
