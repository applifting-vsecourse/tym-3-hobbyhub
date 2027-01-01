import { createFileRoute, Outlet } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { SettingsNav } from "@/features/settings/components/SettingsNav"

export const Route = createFileRoute("/_ProtectedPages/profile/settings")({
  component: SettingsLayout,
})

// ADR-0059: the groups beside the open one. On a phone only the open page is
// here, and the groups are its own page, the index.
function SettingsLayout() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto w-full max-w-column-5xl px-page py-6 md:py-12">
      {/* Not a heading: that is the name of the open group. */}
      <p className="mb-6 typo-h1 text-foreground max-md:hidden">{t("settings.title")}</p>
      <div className="md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:items-start md:gap-12">
        <SettingsNav className="max-md:hidden md:sticky md:top-24" />
        <div className="max-w-2xl">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
