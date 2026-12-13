import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { adminReportQueryOptions } from "@/features/admin/api/reportQueryOptions"
import { AdminFacts } from "@/features/admin/components/AdminFacts"
import { AdminLink } from "@/features/admin/components/AdminLink"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AdminState } from "@/features/admin/components/AdminState"
import { EventIntervention } from "@/features/admin/components/reports/AdminReportDetail/EventIntervention"
import { PairIntervention } from "@/features/admin/components/reports/AdminReportDetail/PairIntervention"
import { ReportSteps } from "@/features/admin/components/reports/AdminReportDetail/ReportSteps"
import { AdminReportsTable } from "@/features/admin/components/reports/AdminReportsTable"
import { ReportStatusBadge } from "@/features/admin/components/reports/ReportStatusBadge"
import { ReportTargetLink } from "@/features/admin/components/reports/ReportTargetLink"
import { useAdminFormat } from "@/features/admin/lib/format"

/** #240, #73, ADR-0023: one report with what to do about it. */
export function AdminReportDetail({ reportId }: { reportId: string }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const query = useQuery(adminReportQueryOptions(reportId))
  if (!query.data) return <AdminState query={query} />

  const report = query.data

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="typo-h1 text-foreground">
          {t(`admin.reports.detailTitle.${report.target.type}`, { name: report.target.name })}
        </h1>
        <span>
          <ReportStatusBadge status={report.status} />
        </span>
      </div>

      <AdminSection title={t("admin.reports.basics")}>
        <AdminFacts
          facts={[
            {
              label: t("admin.reports.target"),
              value: <ReportTargetLink target={report.target} />,
            },
            { label: t("admin.reports.reason"), value: report.reason.name },
            {
              label: t("admin.reports.reporter"),
              value: (
                <AdminLink to={{ kind: "user", id: report.reporter.id }}>
                  {report.reporter.name}
                </AdminLink>
              ),
            },
            { label: t("admin.reports.createdAt"), value: format.dateTime(report.createdAt) },
            { label: t("admin.reports.assignee"), value: report.assignee?.name ?? null },
            ...(report.status === "RESOLVED"
              ? [
                  {
                    label: t("admin.reports.resolvedAt"),
                    value: report.resolvedAt ? format.dateTime(report.resolvedAt) : null,
                  },
                  {
                    label: t("admin.reports.resolutionNote"),
                    value: <span className="whitespace-pre-line">{report.resolutionNote}</span>,
                  },
                ]
              : []),
          ]}
        />
      </AdminSection>

      <AdminSection title={t("admin.reports.text")}>
        <p className="typo-body break-words whitespace-pre-line text-foreground">{report.text}</p>
      </AdminSection>

      <ReportSteps report={report} />

      {report.target.type === "EVENT" ? (
        <EventIntervention eventId={report.target.id} />
      ) : (
        <PairIntervention report={report} />
      )}

      <AdminSection title={t("admin.reports.otherOpenTitle")}>
        {report.otherOpenReports.length === 0 ? (
          <p className="typo-body text-muted-foreground">{t("admin.reports.otherOpenEmpty")}</p>
        ) : (
          <AdminReportsTable
            label={t("admin.reports.otherOpenTitle")}
            rows={report.otherOpenReports}
          />
        )}
      </AdminSection>

      <AdminSection title={t("admin.reports.history.title")}>
        <ol className="flex flex-col gap-3">
          {report.history.map((entry, index) => (
            <li
              key={`${entry.action}-${index}`}
              className="flex flex-col gap-1 border-b border-border pb-3 last:border-b-0"
            >
              <p className="typo-body text-foreground">
                {t(`admin.reports.history.${entry.action}`, {
                  admin: entry.admin?.name ?? "",
                  reporter: report.reporter.name,
                  assignee: entry.description ?? "",
                })}
              </p>
              {entry.action === "RESOLVED" && entry.description ? (
                <p className="typo-small break-words whitespace-pre-line text-muted-foreground">
                  {entry.description}
                </p>
              ) : null}
              <p className="typo-caption text-muted-foreground">{format.dateTime(entry.at)}</p>
            </li>
          ))}
        </ol>
      </AdminSection>
    </div>
  )
}
