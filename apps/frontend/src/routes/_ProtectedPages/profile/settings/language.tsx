import { createFileRoute } from "@tanstack/react-router"

import { LanguageForm } from "@/features/auth/components/LanguageForm"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/language")({
  component: LanguagePage,
})

function LanguagePage() {
  return (
    <SettingsGroup group="language">
      <LanguageForm />
    </SettingsGroup>
  )
}
