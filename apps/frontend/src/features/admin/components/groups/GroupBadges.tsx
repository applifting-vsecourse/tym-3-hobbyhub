import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { AdminGroup } from "@/features/admin/api/adminSchemas"

export function GroupBadges({ group }: { group: Pick<AdminGroup, "status" | "visibility"> }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Badge variant={group.status === "ACTIVE" ? "success" : "secondary"}>
        {t(`admin.groupStatus.${group.status}`)}
      </Badge>
      {group.visibility === "PRIVATE" ? (
        <Badge variant="outline">{t("admin.groups.private")}</Badge>
      ) : null}
    </span>
  )
}
