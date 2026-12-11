import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/ActivityIcon"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import type { EventState } from "@/features/event/components/EventDetail/eventDetailFacts"
import { StateBadge } from "@/features/event/components/EventDetail/StateBadge"

type EventHeadingProps = {
  readonly event: EventDetailData
  readonly activityLabel: string
  readonly state: EventState
  readonly isHidden: boolean
  readonly isPromotedBadgeShown: boolean
  readonly shareAction?: ReactNode
  readonly interestAction?: ReactNode
}

/** The activity, the title with its badges, and sharing and saving beside it. */
export function EventHeading({
  event,
  activityLabel,
  state,
  isHidden,
  isPromotedBadgeShown,
  shareAction,
  interestAction,
}: EventHeadingProps) {
  const { t } = useTranslation()

  return (
    <>
      <p className="flex items-center gap-2 typo-label text-muted-foreground">
        {isActivityKey(event.activity.icon) ? (
          <ActivityIcon
            activity={event.activity.icon}
            className="size-5"
          />
        ) : null}
        {activityLabel}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="typo-h1 text-foreground">{event.title}</h1>
        {state !== "open" ? <StateBadge state={state} /> : null}
        {/* F-07.2: says why someone outside the group cannot find it. */}
        {event.visibility === "GROUP_ONLY" ? (
          <StatusBadge status="neutral">{t("events.detail.groupOnly")}</StatusBadge>
        ) : null}
        {/* #300, #298: paid promotion is labelled for everyone (visibility matrix). */}
        {isPromotedBadgeShown && (event.isPromoted || event.isTopped) ? (
          <StatusBadge status="neutral">{t("events.detail.promoted")}</StatusBadge>
        ) : null}
        {/* #301: only the people on it and those with the invite link get here. */}
        {event.visibility === "PRIVATE" ? (
          <StatusBadge status="neutral">{t("events.visibility.PRIVATE")}</StatusBadge>
        ) : null}
        {isHidden ? (
          <StatusBadge status="neutral">{t("events.detail.hidden.badge")}</StatusBadge>
        ) : null}
        {state === "open" && !isHidden ? shareAction : null}
        {isHidden ? null : interestAction}
      </div>
    </>
  )
}
