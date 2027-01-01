import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { eventPhotoOf } from "@/components/hobbyhub/cards/eventPhotoSource"
import { LinkPreviewCard } from "@/components/hobbyhub/cards/LinkPreviewCard"
import { seatsPhaseOf } from "@/components/hobbyhub/seats/capacity"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import { Skeleton } from "@/components/ui/skeleton"

import { eventDetailQueryOptions } from "@/features/event/api/eventDetailQueryOptions"
import type { EventDetail } from "@/features/event/api/eventSchemas"
import { eventPlace, eventWhen } from "@/features/event/lib/eventLabels"

type EventLinkPreviewProps = {
  eventId: string
  /** The preview is loaded as this person: it shows what they may see, nothing more. */
  viewerId: string | null
  /** The invite link the address carries, for a private event. */
  invite?: string
  /** Shown when there is no preview: the link it stands for. */
  fallback?: ReactNode
  activityLabel: (activity: EventDetail["activity"]) => string
}

/** The event a link in a message leads to; a quiet line when the viewer may not see it. */
export function EventLinkPreview({
  eventId,
  viewerId,
  invite,
  fallback,
  activityLabel,
}: EventLinkPreviewProps) {
  const { t, i18n } = useTranslation()
  const { data: event, isPending } = useQuery({
    ...eventDetailQueryOptions(eventId, viewerId, invite),
    retry: false,
  })

  if (isPending) return <Skeleton className="h-24 w-full" />
  if (!event) {
    return (
      <div className="flex flex-col gap-1 typo-small wrap-anywhere">
        {fallback}
        <p className="text-muted-foreground">{t("events.linkPreview.unavailable")}</p>
      </div>
    )
  }
  const now = new Date()
  const phase = seatsPhaseOf(event, now)
  return (
    <Link
      to="/events/$eventId"
      params={{ eventId }}
      search={{ invite }}
      className="group/preview block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <LinkPreviewCard
        kind={t("events.linkPreview.kind")}
        title={event.title}
        isPromoted={event.isPromoted || event.isTopped}
        details={[
          eventWhen(t, event.startAt, now, i18n.language),
          [activityLabel(event.activity), eventPlace(t, event)].filter(Boolean).join(" · "),
        ]}
        photo={eventPhotoOf(event.imageUrl)}
        activity={event.activity.icon}
        foot={
          event.status !== "PUBLISHED" ? (
            t(`events.linkPreview.status.${event.status}`)
          ) : // An event that has ended may still be published.
          phase === "over" ? (
            t("events.linkPreview.status.FINISHED")
          ) : (
            <FreeSeatsLabel
              taken={event.takenCount}
              max={event.maxParticipants}
              phase={phase}
            />
          )
        }
      />
    </Link>
  )
}
