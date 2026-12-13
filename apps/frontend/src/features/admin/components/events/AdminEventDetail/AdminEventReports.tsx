import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { adminEventReportsQueryOptions } from "@/features/admin/api/reportQueryOptions"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AdminState } from "@/features/admin/components/AdminState"
import { ReportRows } from "@/features/admin/components/reports/ReportRows"

/** #240: reports about the event. Every state, newest first. */
export function AdminEventReports({ eventId }: { eventId: string }) {
  const { t } = useTranslation()
  const query = useQuery(adminEventReportsQueryOptions(eventId))

  return (
    <AdminSection title={t("admin.reports.aboutEvent")}>
      {query.data ? (
        <ReportRows
          label={t("admin.reports.aboutEvent")}
          rows={query.data}
          empty={t("admin.reports.noneAboutEvent")}
        />
      ) : (
        <AdminState query={query} />
      )}
    </AdminSection>
  )
}
