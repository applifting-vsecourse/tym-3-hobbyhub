import { ChangePassword } from "@/features/auth/components/ChangePassword"
import { useSession } from "@/features/auth/hooks/useSession"
import { SettingsGroup } from "@/features/settings/components/SettingsGroup"
import { SignInEmail } from "@/features/settings/components/SignInEmail"

/** Účet a přihlášení, also what Nastavení opens with on a computer. */
export function AccountSettings() {
  const { user } = useSession()

  return (
    <SettingsGroup group="account">
      {user ? (
        <SignInEmail
          email={user.email}
          isVerified={user.emailVerified}
        />
      ) : null}
      <ChangePassword />
    </SettingsGroup>
  )
}
