import { z } from "zod"

// #70, ADR-0010: the administrators' interventions, as the server's
// AUDIT_ACTIONS and AUDIT_TARGET_TYPES name them.

export const auditActionSchema = z.enum([
  "EVENT_HIDDEN",
  "EVENT_RESTORED",
  "USERS_BLOCKED",
  "USERS_UNBLOCKED",
  "REPORT_ASSIGNED",
  "REPORT_RESOLVED",
  "REPORT_REOPENED",
  "ADMINISTRATOR_INVITED",
  "ADMINISTRATOR_INVITATION_RESENT",
  "ADMINISTRATOR_DEACTIVATED",
  "ADMINISTRATOR_REACTIVATED",
])
export type AuditAction = z.infer<typeof auditActionSchema>

export const auditTargetTypeSchema = z.enum(["EVENT", "USER", "REPORT", "ADMINISTRATOR"])
export type AuditTargetType = z.infer<typeof auditTargetTypeSchema>
export const AUDIT_TARGET_TYPES = auditTargetTypeSchema.options

export const auditLogEntrySchema = z.object({
  id: z.string(),
  createdAt: z.coerce.date(),
  admin: z.object({ id: z.string(), name: z.string() }),
  action: auditActionSchema,
  targetType: auditTargetTypeSchema,
  targetId: z.string(),
  description: z.string().nullable(),
})
export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>

export const auditLogPageSchema = z.object({
  items: z.array(auditLogEntrySchema),
  total: z.number(),
})

export type AuditLogFilter = {
  targetType?: AuditTargetType
  adminId?: string
  offset: number
}
