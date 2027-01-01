import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { missingCount } from "@/components/hobbyhub/seats/capacity"
import { FreeSeatsPill } from "@/components/hobbyhub/seats/FreeSeatsPill"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { YourSeat } from "@/components/hobbyhub/seats/YourSeat"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { RosterOrganizer } from "@/features/event/components/detail/EventDetail/RosterOrganizer"
import { SubstituteOffer } from "@/features/event/components/detail/EventDetail/SubstituteOffer"
import { takesSubstitutes, type EventState } from "@/features/event/lib/eventDetailFacts"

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
  const phase =
    state === "open" || state === "full" ? "upcoming" : state === "started" ? "running" : "over"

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
        {/* Once it runs or is over, the badge by the title says so. */}
        {phase === "upcoming" ? (
          <FreeSeatsPill
            taken={event.takenCount}
            max={event.maxParticipants}
            className="bg-signal-foreground"
          />
        ) : null}
      </div>
      <RosterSeats
        size="lg"
        surface="dark"
        taken={event.takenCount}
        min={event.minParticipants}
        capacity={event.maxParticipants}
        phase={phase}
      />
      {/* The one thing about the minimum a player may care about: whether it will happen. */}
      {missing > 0 && state === "open" ? (
        <p className="typo-label">{t("events.detail.missingToPlay", { count: missing })}</p>
      ) : null}
      <p className="typo-small text-signal-soft">
        {t("events.detail.seats", { taken: event.takenCount, total: event.maxParticipants })}
        {/* ADR-0051: the number is for everyone, the names for the organizers. */}
        {event.substituteCount > 0
          ? ` · ${t("events.detail.substituteCount", { count: event.substituteCount })}`
          : null}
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
        ) : state === "full" && takesSubstitutes(event) ? (
          <SubstituteOffer
            approvalMode={event.approvalMode}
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
