import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { AdminUser } from "@/features/admin/api/adminSchemas"

/** Whether the account may be used; anything but ACTIVE stands out. */
export function UserStatusBadge({ status }: { status: AdminUser["status"] }) {
  const { t } = useTranslation()
  return (
    <Badge variant={status === "ACTIVE" ? "secondary" : "destructive"}>
      {t(`admin.userStatus.${status}`)}
    </Badge>
  )
}
