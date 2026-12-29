import { useTranslation } from "react-i18next"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { takesSubstitutes, type EventState } from "@/features/event/lib/eventDetailFacts"

type EventStateNotesProps = {
  readonly event: EventDetailData
  readonly state: EventState
  readonly isHidden: boolean
}

/** Why the event is hidden, what its state means and why it was cancelled. */
export function EventStateNotes({ event, state, isHidden }: EventStateNotesProps) {
  const { t } = useTranslation()
  // For everyone who sees the event, so it says neither "ty" nor "vy".
  const stateKey = state === "full" && takesSubstitutes(event) ? "fullSubstitutes" : state

  return (
    <>
      {/* Only the organizers get here; nobody else sees the event. */}
      {isHidden ? (
        <p className="typo-body text-foreground">
          {t("events.detail.hidden.text", { reason: event.hiddenReason })}
        </p>
      ) : null}
      {stateKey !== "open" ? (
        <p className="typo-body text-foreground">{t(`events.detail.state.${stateKey}Text`)}</p>
      ) : null}
      {state === "cancelled" && event.cancellationReason ? (
        <p className="typo-body text-muted-foreground">
          {[
            t("events.detail.cancellationReason", { reason: event.cancellationReason }),
            event.cancellationNote,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </>
  )
}
