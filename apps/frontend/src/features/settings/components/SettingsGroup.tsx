import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"

import type { SettingsGroupId } from "@/features/settings/lib/settingsGroups"

type SettingsGroupProps = {
  group: SettingsGroupId
  children: ReactNode
}

/** One group of Nastavení: its name, on a phone the way back to the others, and its sections. */
export function SettingsGroup({ group, children }: SettingsGroupProps) {
  const { t } = useTranslation()
  const title = t(`settings.groups.${group}.title`)

  return (
    <div className="flex flex-col">
      <Seo title={title} />
      <BackLink
        to={ROUTES.settings}
        label={t("settings.backToGroups")}
      />
      <h1 className="mb-6 typo-h1 text-foreground md:typo-h2">{title}</h1>
      <div className="flex flex-col gap-8">{children}</div>
    </div>
  )
}
