import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

/** The event a rating belongs to and the day it was given. */
export function EventAndDay({
  event,
  createdAt,
  prefix,
}: {
  event: { id: string; title: string }
  createdAt: Date
  /** Which way the rating went, on the sent ones. */
  prefix?: string
}) {
  const { i18n } = useTranslation()
  const day = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(
    createdAt,
  )

  return (
    <p className="typo-small break-words text-muted-foreground">
      {prefix ? `${prefix} · ` : null}
      <Link
        to="/events/$eventId"
        params={{ eventId: event.id }}
        className="underline-offset-4 hover:underline"
      >
        {event.title}
      </Link>
      {` · ${day}`}
    </p>
  )
}
