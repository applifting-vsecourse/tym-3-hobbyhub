import { useTranslation } from "react-i18next"

import type { AuditLogEntry } from "@/features/admin/api/auditLogSchemas"
import { AdminLink } from "@/features/admin/components/AdminLink"

/** What the intervention was about, as a link to it in the administration. */
export function AuditTargetLink({ entry }: { entry: AuditLogEntry }) {
  const { t } = useTranslation()
  const label = t(`admin.auditLog.targets.${entry.targetType}`)
  switch (entry.targetType) {
    case "EVENT":
      return <AdminLink to={{ kind: "event", id: entry.targetId }}>{label}</AdminLink>
    case "USER":
      return <AdminLink to={{ kind: "user", id: entry.targetId }}>{label}</AdminLink>
    case "REPORT":
      return <AdminLink to={{ kind: "report", id: entry.targetId }}>{label}</AdminLink>
    case "ADMINISTRATOR":
      return <AdminLink to={{ kind: "administrators" }}>{label}</AdminLink>
  }
}
