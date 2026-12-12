import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { AdminTable } from "@/components/hobbyhub/AdminTable"

import { adminGroupRequestsQueryOptions } from "@/features/admin/api/adminQueryOptions"
import type { AdminGroupRequest } from "@/features/admin/api/adminSchemas"
import { AdminSection } from "@/features/admin/components/AdminSection"
import { AdminState } from "@/features/admin/components/AdminState"
import { useAdminFormat } from "@/features/admin/lib/format"

export function PendingRequests({ groupId }: { groupId: string }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const query = useQuery(adminGroupRequestsQueryOptions(groupId))
  const title = t("admin.group.requests")

  return (
    <AdminSection title={title}>
      {!query.data ? (
        <AdminState query={query} />
      ) : query.data.length === 0 ? (
        <p className="typo-body text-muted-foreground">{t("admin.group.noRequests")}</p>
      ) : (
        <AdminTable<AdminGroupRequest>
          label={title}
          rows={query.data}
          rowKey={(request) => request.id}
          primary={{
            key: "name",
            header: t("admin.users.name"),
            cell: (request) => request.applicant.name,
          }}
          columns={[
            {
              key: "message",
              header: t("admin.group.message"),
              cell: (request) => request.message ?? t("admin.none"),
            },
            {
              key: "requestedAt",
              header: t("admin.group.requestedAt"),
              cell: (request) => format.dateTime(request.requestedAt),
            },
          ]}
        />
      )}
    </AdminSection>
  )
}
