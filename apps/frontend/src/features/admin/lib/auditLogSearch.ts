import { z } from "zod"

import { auditTargetTypeSchema, type AuditLogFilter } from "@/features/admin/api/auditLogSchemas"

/** `?target=&admin=&offset=` of the audit log; anything odd falls back. */
export const auditLogSearchSchema = z.object({
  target: auditTargetTypeSchema.optional().catch(undefined),
  admin: z.string().min(1).optional().catch(undefined),
  offset: z.number().int().min(0).optional().catch(undefined),
})

export type AuditLogSearch = z.infer<typeof auditLogSearchSchema>

export const toAuditLogFilter = (search: AuditLogSearch): AuditLogFilter => ({
  targetType: search.target,
  adminId: search.admin,
  offset: search.offset ?? 0,
})

/** The URL keeps only what differs from the whole log, first page. */
export const toAuditLogSearch = (filter: AuditLogFilter): AuditLogSearch => ({
  target: filter.targetType,
  admin: filter.adminId,
  offset: filter.offset || undefined,
})
