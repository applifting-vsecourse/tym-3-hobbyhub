import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { NextEventButton } from "@/components/hobbyhub/cards/NextEventButton"

import type { UpcomingEvent } from "@/features/event/api/myEventsSchemas"

/**
 * What the host has to do about their next event: answer the requests, else
 * find the people still missing. Nothing when it needs nothing.
 */
export function HostTask({
  upcoming,
  onInvite,
}: {
  upcoming: UpcomingEvent
  onInvite: (upcoming: UpcomingEvent) => void
}) {
  const { t } = useTranslation()
  const { event, pendingRequestCount, isPrivate } = upcoming

  if (pendingRequestCount > 0) {
    return (
      <NextEventButton
        asChild
        tone="primary"
        className="max-md:flex-1"
      >
        <Link
          to="/events/$eventId/participants"
          params={{ eventId: event.id }}
          search={{ tab: "requests" }}
        >
          {t("myEvents.next.decide", { count: pendingRequestCount })}
        </Link>
      </NextEventButton>
    )
  }
  if (!upcoming.needsPeople) return null
  return isPrivate ? (
    // Only its invite link lets anyone in, and the detail has that.
    <NextEventButton
      asChild
      tone="primary"
      className="max-md:flex-1"
    >
      <Link
        to="/events/$eventId"
        params={{ eventId: event.id }}
      >
        {t("myEvents.next.invite")}
      </Link>
    </NextEventButton>
  ) : (
    <NextEventButton
      tone="primary"
      className="max-md:flex-1"
      onClick={() => onInvite(upcoming)}
    >
      {t("myEvents.next.invite")}
    </NextEventButton>
  )
}
