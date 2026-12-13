import { useTranslation } from "react-i18next"

import type { AdminReportSummary } from "@/features/admin/api/reportSchemas"
import { AdminLink } from "@/features/admin/components/AdminLink"

/** What a report is about, as a link to its detail in the administration. */
export function ReportTargetLink({ target }: { target: AdminReportSummary["target"] }) {
  const { t } = useTranslation()
  return (
    <span className="flex flex-col">
      <AdminLink to={{ kind: target.type === "EVENT" ? "event" : "user", id: target.id }}>
        {target.name}
      </AdminLink>
      <span className="typo-caption text-muted-foreground">
        {t(`admin.reports.targetType.${target.type}`)}
      </span>
    </span>
  )
}
