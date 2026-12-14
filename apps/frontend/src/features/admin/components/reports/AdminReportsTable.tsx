import { useTranslation } from "react-i18next"

import { AdminTable } from "@/components/hobbyhub/AdminTable"

import type { AdminReportListItem, AdminReportSummary } from "@/features/admin/api/reportSchemas"
import { AdminLink } from "@/features/admin/components/AdminLink"
import { ReportStatusBadge } from "@/features/admin/components/reports/ReportStatusBadge"
import { ReportTargetLink } from "@/features/admin/components/reports/ReportTargetLink"
import { useAdminFormat } from "@/features/admin/lib/format"

type AdminReportsTableProps = {
  label: string
  rows: (AdminReportSummary & Partial<Pick<AdminReportListItem, "otherOpenReports">>)[]
}

/**
 * #240, #73: reports in the queue and in the details of a user or an event.
 * The first column leads to the report; the target has its own column.
 */
export function AdminReportsTable({ label, rows }: AdminReportsTableProps) {
  const { t } = useTranslation()
  const format = useAdminFormat()

  return (
    <AdminTable<AdminReportsTableProps["rows"][number]>
      label={label}
      rows={rows}
      rowKey={(report) => report.id}
      primary={{
        key: "reason",
        header: t("admin.reports.reason"),
        cell: (report) => (
          <AdminLink to={{ kind: "report", id: report.id }}>{report.reason.name}</AdminLink>
        ),
      }}
      columns={[
        {
          key: "target",
          header: t("admin.reports.target"),
          cell: (report) => (
            <span className="flex flex-col gap-1">
              <ReportTargetLink target={report.target} />
              {report.otherOpenReports ? (
                <span className="typo-caption text-muted-foreground">
                  {t("admin.reports.otherOpen", { count: report.otherOpenReports })}
                </span>
              ) : null}
            </span>
          ),
        },
        {
          key: "status",
          header: t("admin.reports.state"),
          cell: (report) => <ReportStatusBadge status={report.status} />,
        },
        {
          key: "reporter",
          header: t("admin.reports.reporter"),
          cell: (report) => (
            <AdminLink to={{ kind: "user", id: report.reporter.id }}>
              {report.reporter.name}
            </AdminLink>
          ),
        },
        {
          key: "assignee",
          header: t("admin.reports.assignee"),
          cell: (report) => report.assignee?.name ?? t("admin.none"),
        },
        {
          key: "createdAt",
          header: t("admin.reports.createdAt"),
          cell: (report) => format.dateTime(report.createdAt),
        },
      ]}
    />
  )
}
