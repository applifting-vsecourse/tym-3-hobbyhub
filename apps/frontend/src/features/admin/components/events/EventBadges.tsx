import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { AdminEvent } from "@/features/admin/api/adminSchemas"

/** The status, and the marks that only the administration sees. */
export function EventBadges({
  event,
}: {
  event: Pick<AdminEvent, "status" | "visibility" | "isHidden">
}) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Badge variant={event.status === "PUBLISHED" ? "success" : "secondary"}>
        {t(`admin.eventStatus.${event.status}`)}
      </Badge>
      {event.isHidden ? <Badge variant="destructive">{t("admin.events.hidden")}</Badge> : null}
      {event.visibility === "PUBLIC" ? null : (
        <Badge variant="outline">{t(`admin.eventVisibility.${event.visibility}`)}</Badge>
      )}
    </span>
  )
}
