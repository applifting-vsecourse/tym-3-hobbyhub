import { createFileRoute } from "@tanstack/react-router"

import { useSession } from "@/features/auth/hooks/useSession"
import { EmailSettings } from "@/features/notification/components/EmailSettings"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/emails")({
  component: EmailsPage,
})

// The link at the end of every notification e-mail leads here.
function EmailsPage() {
  const { user } = useSession()

  return (
    <SettingsGroup group="emails">
      {user ? <EmailSettings email={user.email} /> : null}
    </SettingsGroup>
  )
}
