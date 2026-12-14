import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { adminUserEventsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AdminState } from "@/features/admin/components/AdminState"
import { EventRows } from "@/features/admin/components/users/AdminUserDetail/EventRows"

export function UserEvents({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const query = useQuery(adminUserEventsQueryOptions(userId))

  return (
    <>
      <AdminSection title={t("admin.user.organized")}>
        {query.data ? (
          <EventRows
            label={t("admin.user.organized")}
            rows={query.data.organized}
            empty={t("admin.user.noOrganized")}
          />
        ) : (
          <AdminState query={query} />
        )}
      </AdminSection>
      <AdminSection title={t("admin.user.participations")}>
        {query.data ? (
          <EventRows
            label={t("admin.user.participations")}
            rows={query.data.participations}
            empty={t("admin.user.noParticipations")}
          />
        ) : (
          <AdminState query={query} />
        )}
      </AdminSection>
    </>
  )
}
