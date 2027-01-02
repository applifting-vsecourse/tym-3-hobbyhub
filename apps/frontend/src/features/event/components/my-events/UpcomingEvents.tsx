import { useId, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { StatusBadge, type Status } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { UpcomingEvent, UpcomingStatus } from "@/features/event/api/myEventsSchemas"
import { LoadMore } from "@/features/event/components/my-events/LoadMore"
import { MyEventRow, type ActivityLabel } from "@/features/event/components/my-events/MyEventRow"
import { ApplicationMenu } from "@/features/event/components/my-events/UpcomingEvents/ApplicationMenu"
import { applicationActionOf, type ApplicationAction } from "@/features/event/lib/myEvents"
import type { PagedList } from "@/features/event/lib/pagedList"

/** A phone shows this many before it asks; the saved events under them stay in reach. */
const PHONE_COUNT = 3

const BADGES: Record<UpcomingStatus, Status> = {
  HOST: "hosting",
  APPROVED: "approved",
  SUBSTITUTE: "substitute",
  PENDING: "pending",
}

type UpcomingEventsProps = {
  list: PagedList<UpcomingEvent>
  now: Date
  activityLabel: ActivityLabel
  onAction: (action: ApplicationAction, item: UpcomingEvent) => void
  /** Under the heading, e.g. how much premium lets the member host. */
  note?: ReactNode
}

/** What is ahead after the next event, soonest first, whichever side the person is on. */
export function UpcomingEvents({ list, now, activityLabel, onAction, note }: UpcomingEventsProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const [isUnfolded, setIsUnfolded] = useState(false)
  const events = list.items
  const foldedCount = isUnfolded ? 0 : Math.max(0, events.length - PHONE_COUNT)
  const hasMenu = events.some((item) => applicationActionOf(item, now) !== null)

  const rows = (items: UpcomingEvent[]) =>
    items.map((item) => {
      const action = applicationActionOf(item, now)
      const isHost = item.status === "HOST"
      return (
        <MyEventRow
          key={item.event.id}
          event={item.event}
          now={now}
          activityLabel={activityLabel}
          isHost={isHost}
          isPrivate={item.isPrivate}
          shouldKeepMenuRoom={hasMenu}
          menu={
            action ? (
              <ApplicationMenu
                title={item.event.title}
                action={action}
                onAction={() => onAction(action, item)}
              />
            ) : undefined
          }
          badge={
            <span className="flex flex-wrap gap-2">
              <StatusBadge status={BADGES[item.status]}>
                {t(`myEvents.status.${item.status}`)}
              </StatusBadge>
              {/* Only the organizer still sees it; the detail says why. */}
              {item.isHidden ? (
                <StatusBadge status="neutral">{t("myEvents.hidden")}</StatusBadge>
              ) : null}
            </span>
          }
        />
      )
    })

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("myEvents.others.title")}
      </h2>
      {note}
      <div className="flex flex-col">
        <ul>{rows(events.slice(0, PHONE_COUNT))}</ul>
        {events.length > PHONE_COUNT ? (
          <ul className={cn(!isUnfolded && "max-md:hidden")}>{rows(events.slice(PHONE_COUNT))}</ul>
        ) : null}
        {foldedCount > 0 ? (
          <Button
            variant="ghost"
            className="-ml-4 self-start md:hidden"
            onClick={() => setIsUnfolded(true)}
          >
            {t("myEvents.others.showMore", { count: foldedCount })}
          </Button>
        ) : null}
        {list.hasMore ? (
          <div className={cn("flex flex-col", foldedCount > 0 && "max-md:hidden")}>
            <LoadMore
              isLoading={list.isLoadingMore}
              onLoadMore={list.onLoadMore}
            />
          </div>
        ) : null}
      </div>
    </section>
  )
}
