import { useTranslation } from "react-i18next"

import { NavList } from "@/components/hobbyhub/navigation/NavList"

import { SETTINGS_GROUPS } from "@/features/settings/lib/settingsGroups"

/** Nastavení on a phone: the groups with what is in them, each a page of its own. */
export function SettingsList() {
  const { t } = useTranslation()

  return (
    <NavList
      label={t("settings.nav")}
      items={SETTINGS_GROUPS.map((group) => ({
        ...group,
        title: t(`settings.groups.${group.id}.title`),
        hint: t(`settings.groups.${group.id}.hint`),
      }))}
    />
  )
}
