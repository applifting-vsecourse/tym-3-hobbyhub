import { useTranslation } from "react-i18next"

import { AdminTable } from "@/components/hobbyhub/AdminTable"
import { Badge } from "@/components/ui/badge"

import type { AdminEvent, AdminUserEvents } from "@/features/admin/api/adminSchemas"
import { AdminLink } from "@/features/admin/components/AdminLink"
import { EventBadges } from "@/features/admin/components/events/EventBadges"
import { useAdminFormat } from "@/features/admin/lib/format"

type EventRow = AdminEvent & {
  participationStatus?: AdminUserEvents["participations"][number]["participationStatus"]
}

export function EventRows({
  label,
  rows,
  empty,
}: {
  label: string
  rows: EventRow[]
  empty: string
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  if (rows.length === 0) return <p className="typo-body text-muted-foreground">{empty}</p>

  return (
    <AdminTable<EventRow>
      label={label}
      rows={rows}
      rowKey={(event) => event.id}
      primary={{
        key: "title",
        header: t("admin.events.name"),
        cell: (event) => <AdminLink to={{ kind: "event", id: event.id }}>{event.title}</AdminLink>,
      }}
      columns={[
        {
          key: "state",
          header: t("admin.events.state"),
          cell: (event) => (
            <span className="inline-flex flex-wrap gap-1">
              <EventBadges event={event} />
              {event.participationStatus ? (
                <Badge variant="outline">
                  {t(`admin.participationStatus.${event.participationStatus}`)}
                </Badge>
              ) : null}
            </span>
          ),
        },
        {
          key: "startAt",
          header: t("admin.events.startAt"),
          cell: (event) => format.dateTime(event.startAt),
        },
      ]}
    />
  )
}
