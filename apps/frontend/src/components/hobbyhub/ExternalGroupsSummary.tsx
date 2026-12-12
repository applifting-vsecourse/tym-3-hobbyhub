import { useTranslation } from "react-i18next"

import type { ExternalGroup } from "@/lib/externalGroups"

/** "3× muž, 25 let", for a composition that can no longer change. */
export function ExternalGroupsSummary({ groups }: { readonly groups: readonly ExternalGroup[] }) {
  const { t } = useTranslation()
  if (groups.length === 0) {
    return <p className="typo-small text-muted-foreground">{t("events.externalGroups.empty")}</p>
  }
  return (
    <ul className="flex flex-col gap-1">
      {groups.map((group, index) => (
        <li
          // The groups have no id of their own and never move here.
          key={index}
          className="typo-body text-foreground"
        >
          {t("events.externalGroups.summary", {
            count: group.count,
            gender: t(`events.externalGroups.summaryGender.${group.gender}`),
            age: group.age,
          })}
        </li>
      ))}
    </ul>
  )
}
