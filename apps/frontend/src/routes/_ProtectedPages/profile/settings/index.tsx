import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { DESKTOP_QUERY, useMediaQuery } from "@/hooks/useMediaQuery"
import { AccountSettings } from "@/routes/_ProtectedPages/profile/settings/-account/AccountSettings"

import { SettingsList } from "@/features/settings/components/SettingsList"

export const Route = createFileRoute("/_ProtectedPages/profile/settings/")({
  component: SettingsPage,
})

// On a phone the list of the groups. On a computer that list is beside the
// page already, so the first group is open.
function SettingsPage() {
  const { t } = useTranslation()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)

  if (isDesktop) return <AccountSettings />
  return (
    <div className="flex flex-col">
      <Seo title={t("settings.title")} />
      <BackLink
        to={ROUTES.profile}
        label={t("settings.back")}
      />
      <h1 className="mb-3 typo-h1 text-foreground">{t("settings.title")}</h1>
      <SettingsList />
    </div>
  )
}
