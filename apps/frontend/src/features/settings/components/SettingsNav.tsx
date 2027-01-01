import { useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { SideNav } from "@/components/hobbyhub/navigation/SideNav"

import { SETTINGS_GROUPS, settingsGroupForPath } from "@/features/settings/lib/settingsGroups"

/** The groups of Nastavení beside the open one. */
export function SettingsNav({ className }: { className?: string }) {
  const { t } = useTranslation()
  const activeId = useLocation({ select: ({ pathname }) => settingsGroupForPath(pathname) })

  return (
    <SideNav
      label={t("settings.nav")}
      items={SETTINGS_GROUPS.map((group) => ({
        ...group,
        title: t(`settings.groups.${group.id}.title`),
      }))}
      activeId={activeId}
      className={className}
    />
  )
}
