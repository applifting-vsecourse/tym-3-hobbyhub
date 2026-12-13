import type { AdminReportListItem } from "@/features/admin/api/reportSchemas"
import { AdminReportsTable } from "@/features/admin/components/reports/AdminReportsTable"

export function ReportRows({
  label,
  rows,
  empty,
}: {
  label: string
  rows: AdminReportListItem[]
  empty: string
}) {
  return rows.length === 0 ? (
    <p className="typo-body text-muted-foreground">{empty}</p>
  ) : (
    <AdminReportsTable
      label={label}
      rows={rows}
    />
  )
}
