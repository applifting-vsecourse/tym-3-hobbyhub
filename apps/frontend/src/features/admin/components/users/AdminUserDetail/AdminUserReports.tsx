import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { adminUserReportsQueryOptions } from "@/features/admin/api/reportQueryOptions"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AdminState } from "@/features/admin/components/AdminState"
import { ReportRows } from "@/features/admin/components/reports/ReportRows"

/** #240: reports about the person, and the ones they filed. Every state, newest first. */
export function AdminUserReports({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const query = useQuery(adminUserReportsQueryOptions(userId))

  return (
    <>
      <AdminSection title={t("admin.reports.aboutUser")}>
        {query.data ? (
          <ReportRows
            label={t("admin.reports.aboutUser")}
            rows={query.data.about}
            empty={t("admin.reports.noneAboutUser")}
          />
        ) : (
          <AdminState query={query} />
        )}
      </AdminSection>
      <AdminSection title={t("admin.reports.filedByUser")}>
        {query.data ? (
          <ReportRows
            label={t("admin.reports.filedByUser")}
            rows={query.data.filed}
            empty={t("admin.reports.noneFiledByUser")}
          />
        ) : (
          <AdminState query={query} />
        )}
      </AdminSection>
    </>
  )
}
