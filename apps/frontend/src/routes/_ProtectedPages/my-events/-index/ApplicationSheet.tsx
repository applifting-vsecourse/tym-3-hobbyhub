import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { eventKeys } from "@/features/event/api/eventKeys"
import type { EventListItem } from "@/features/event/api/eventSchemas"
import { eventClock, eventDate, eventPlaceAndLevel } from "@/features/event/lib/eventLabels"
import type { ApplicationAction } from "@/features/event/lib/myEvents"
import { CancelParticipationSheet } from "@/features/participation-request/components/CancelParticipationSheet"

/** Which application's sheet is open, and on which step; `step` is null while it is closed. */
export type ApplicationSheetState = {
  eventId: string | null
  step: ApplicationAction | null
}

type ApplicationSheetProps = {
  /** The loaded events; the sheet shows the current state of the chosen one. */
  events: EventListItem[]
  state: ApplicationSheetState
  onStepChange: (step: ApplicationAction | null) => void
}

/**
 * "Nemůžu přijít" and a row's menu open the same dialog as the event detail. It
 * stays mounted, so it animates in and out, and it reads the event from
 * the list on every render instead of keeping a copy from when it opened.
 */
export function ApplicationSheet({ events, state, onStepChange }: ApplicationSheetProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()

  const current = events.find(({ id }) => id === state.eventId) ?? null
  // The last event shown, for when a refresh drops the row while the sheet
  // animates out: it closes on the event it was about.
  const [lastEvent, setLastEvent] = useState<EventListItem | null>(current)
  if (current && current !== lastEvent) setLastEvent(current)
  const event = current ?? (lastEvent?.id === state.eventId ? lastEvent : null)

  // The seat changes the occupancy and the viewer's sign-up wherever the event
  // shows: its detail, as the detail's own sheet refreshes it, and the lists.
  const refreshEvent = () =>
    event
      ? Promise.all([
          queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
          queryClient.invalidateQueries({ queryKey: eventKeys.lists() }),
        ])
      : Promise.resolve()

  return (
    <CancelParticipationSheet
      eventId={event?.id ?? ""}
      event={{
        title: event?.title ?? "",
        day: event ? eventDate(t, event.startAt, new Date(), i18n.language) : "",
        time: event ? eventClock(t, event.startAt, new Date(), i18n.language) : "",
        place: event ? eventPlaceAndLevel(t, event) : "",
        taken: event?.takenCount ?? 0,
        min: event?.minParticipants ?? 0,
        max: event?.maxParticipants ?? 0,
      }}
      // Nothing to show before a row was chosen.
      step={event ? state.step : null}
      onStepChange={onStepChange}
      onChange={refreshEvent}
    />
  )
}
