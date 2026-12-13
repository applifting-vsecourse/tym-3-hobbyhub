import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { ReportStatus } from "@/features/admin/api/reportSchemas"

const STATUS_VARIANT = {
  NEW: "pending",
  IN_PROGRESS: "secondary",
  RESOLVED: "success",
} as const satisfies Record<ReportStatus, string>

/** #240: new waits for someone, in progress is in someone's hands, resolved is done. */
export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useTranslation()
  return <Badge variant={STATUS_VARIANT[status]}>{t(`admin.reports.status.${status}`)}</Badge>
}
