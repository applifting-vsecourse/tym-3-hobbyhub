import { useCallback } from "react"
import { createFileRoute } from "@tanstack/react-router"

import type { AuditLogFilter } from "@/features/admin/api/auditLogSchemas"
import { AdminAuditLog } from "@/features/admin/components/AdminAuditLog"
import {
  auditLogSearchSchema,
  toAuditLogFilter,
  toAuditLogSearch,
} from "@/features/admin/lib/auditLogSearch"

export const Route = createFileRoute("/admin/_AdminPages/audit-log")({
  validateSearch: auditLogSearchSchema,
  component: Page,
})

function Page() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const onChange = useCallback(
    (next: AuditLogFilter) => void navigate({ search: toAuditLogSearch(next) }),
    [navigate],
  )

  return (
    <AdminAuditLog
      filter={toAuditLogFilter(search)}
      onChange={onChange}
    />
  )
}
