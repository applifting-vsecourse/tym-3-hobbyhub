import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { missingCount } from "@/components/hobbyhub/seats/capacity"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { YourSeat } from "@/components/hobbyhub/seats/YourSeat"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { RosterOrganizer } from "@/features/event/components/detail/EventDetail/RosterOrganizer"
import type { EventState } from "@/features/event/lib/eventDetailFacts"

type EventRosterProps = {
  readonly event: EventDetailData
  readonly state: EventState
  readonly isHidden: boolean
  readonly joinAction: ReactNode
  readonly ownRequest?: ReactNode
  readonly freeSpotWatch?: ReactNode
  readonly isOrganizerLinked: boolean
  readonly organizerActions?: ReactNode
  readonly inviteLink?: ReactNode
}

/** The seats, the way to one of them, and who runs the event. */
export function EventRoster({
  event,
  state,
  isHidden,
  joinAction,
  ownRequest,
  freeSpotWatch,
  isOrganizerLinked,
  organizerActions,
  inviteLink,
}: EventRosterProps) {
  const { t } = useTranslation()
  const missing = missingCount({ taken: event.takenCount, min: event.minParticipants })

  return (
    <aside
      aria-labelledby="roster-heading"
      className="flex h-fit flex-col gap-4 rounded-xl bg-signal p-4 text-signal-foreground"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="roster-heading"
          className="typo-h3"
        >
          {t("events.detail.roster")}
        </h2>
        {missing > 0 && state === "open" ? (
          <span className="rounded-full bg-signal-foreground px-2.5 py-0.75 typo-small text-signal">
            {t("events.detail.missingToMin", { count: missing })}
          </span>
        ) : null}
      </div>
      <RosterSeats
        size="lg"
        surface="dark"
        taken={event.takenCount}
        min={event.minParticipants}
        capacity={event.maxParticipants}
      />
      <p className="typo-small text-signal-soft">
        {t("events.detail.seats", { taken: event.takenCount, total: event.maxParticipants })}
      </p>
      {ownRequest ??
        (isHidden ? (
          <p className="typo-small text-signal-soft">{t("events.detail.hidden.seats")}</p>
        ) : state === "open" ? (
          <YourSeat
            surface="dark"
            description={t(
              event.approvalMode === "MANUAL"
                ? "events.detail.approvalManual"
                : "events.detail.approvalAutomatic",
            )}
            action={joinAction}
          />
        ) : null)}
      {isHidden ? null : freeSpotWatch}
      <RosterOrganizer
        event={event}
        isOrganizerLinked={isOrganizerLinked}
        isHidden={isHidden}
        organizerActions={organizerActions}
        inviteLink={inviteLink}
      />
    </aside>
  )
}
