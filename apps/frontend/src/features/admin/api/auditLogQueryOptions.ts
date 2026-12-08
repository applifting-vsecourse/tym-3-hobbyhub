import { keepPreviousData, queryOptions } from "@tanstack/react-query"

import { adminKeys } from "@/features/admin/api/adminKeys"
import { auditLogPageSchema, type AuditLogFilter } from "@/features/admin/api/auditLogSchemas"
import { adminApi } from "@/features/admin/lib/admin-api"

// #70: the audit log, newest first.
export const auditLogQueryOptions = (filter: AuditLogFilter) =>
  queryOptions({
    queryKey: adminKeys.auditLog(filter),
    queryFn: async () =>
      auditLogPageSchema.parse(
        await adminApi
          .get("audit-log", {
            searchParams: {
              ...(filter.targetType ? { targetType: filter.targetType } : {}),
              ...(filter.adminId ? { adminId: filter.adminId } : {}),
              offset: filter.offset,
            },
          })
          .json(),
      ),
    placeholderData: keepPreviousData,
  })
