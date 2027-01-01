import { createFileRoute } from "@tanstack/react-router"

import { AccountSettings } from "@/routes/_ProtectedPages/profile/settings/-account/AccountSettings"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/account")({
  component: AccountSettings,
})
