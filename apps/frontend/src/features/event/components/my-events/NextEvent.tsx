import { Link } from "@tanstack/react-router"
import { Navigation } from "lucide-react"
import { useTranslation } from "react-i18next"

import { NextEventButton } from "@/components/hobbyhub/cards/NextEventButton"
import { NextEventCard } from "@/components/hobbyhub/cards/NextEventCard"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import type { UpcomingEvent } from "@/features/event/api/myEventsSchemas"
import { HostTask } from "@/features/event/components/my-events/NextEvent/HostTask"
import { nextEventSummary } from "@/features/event/components/my-events/NextEvent/nextEventSummary"
import { eventEnd, eventPlace, eventWhen } from "@/features/event/lib/eventLabels"
import { eventSeatsOf } from "@/features/event/lib/eventSeats"
import { applicationActionOf, timeUntil } from "@/features/event/lib/myEvents"
import { currentMapsPlatform, listNavigationLink } from "@/features/event/lib/navigationLink"

type NextEventProps = {
  upcoming: UpcomingEvent
  now: Date
  /** Opens the window for giving up the seat. */
  onCancel: (event: EventListItem) => void
  /** Opens the window for finding people. */
  onInvite: (upcoming: UpcomingEvent) => void
}

/**
 * The event the person is off to next. The main button is what there is to do:
 * for its host what the event needs, else the way to the event itself.
 */
export function NextEvent({ upcoming, now, onCancel, onInvite }: NextEventProps) {
  const { t, i18n } = useTranslation()
  const { event, status, isHidden, isPrivate } = upcoming
  const isHost = status === "HOST"
  const seats = eventSeatsOf(event, now)
  const isRunning = seats.phase === "running"
  const end = eventEnd(event.startAt, event.endAt, i18n.language)
  const navigation = isHost ? null : listNavigationLink(event, currentMapsPlatform())
  const hasTask = upcoming.pendingRequestCount > 0 || upcoming.needsPeople

  return (
    <NextEventCard
      {...seats}
      countdown={
        isRunning
          ? t("myEvents.next.running")
          : t("myEvents.next.startsIn", { when: timeUntil(event.startAt, now, i18n.language) })
      }
      when={
        isRunning
          ? t("myEvents.next.until", { time: end })
          : eventWhen(t, event.startAt, now, i18n.language)
      }
      title={event.title}
      isPromoted={event.isPromoted || event.isTopped}
      isPrivate={isPrivate}
      place={[eventPlace(t, event), isRunning ? null : t("myEvents.next.lastsUntil", { time: end })]
        .filter(Boolean)
        .join(" · ")}
      summary={nextEventSummary(t, event, { isHost, phase: seats.phase })}
      badge={
        isHost ? (
          <span className="flex flex-wrap gap-2">
            {isHidden ? <StatusBadge status="neutral">{t("myEvents.hidden")}</StatusBadge> : null}
            <StatusBadge status="hosting">{t("myEvents.status.HOST")}</StatusBadge>
          </span>
        ) : undefined
      }
    >
      <HostTask
        upcoming={upcoming}
        onInvite={onInvite}
      />
      <NextEventButton
        asChild
        tone={hasTask ? "outline" : "primary"}
        className="max-md:flex-1"
      >
        <Link
          to="/events/$eventId"
          params={{ eventId: event.id }}
        >
          {t("myEvents.next.open")}
        </Link>
      </NextEventButton>
      {navigation ? (
        <NextEventButton
          asChild
          className="max-md:flex-1"
        >
          <a
            href={navigation.href}
            {...(navigation.isWebPage ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            <Navigation aria-hidden />
            {t("myEvents.next.navigate")}
          </a>
        </NextEventButton>
      ) : null}
      {applicationActionOf(upcoming, now) === "cancel" ? (
        <NextEventButton
          tone="ghost"
          className="max-md:w-full"
          onClick={() => onCancel(event)}
        >
          {t("myEvents.next.cancel")}
        </NextEventButton>
      ) : null}
    </NextEventCard>
  )
}
