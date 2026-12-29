import type { ReactNode } from "react"

import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import {
  RequestedEventRow,
  type RequestedEvent,
} from "@/features/participation-request/components/RequestedEventRow"

/** The confirmation after sending: the roster, what happens next and the request's state. */
export function SentView({
  event,
  text,
  status,
  gearPrompt,
}: {
  event: RequestedEvent
  text: string
  status: "pending" | "approved" | "substitute"
  /** The ad for gear under the event, when the person sees ads. */
  gearPrompt?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-4 pb-1 text-center">
      <RosterSeats
        size="md"
        taken={event.taken}
        min={event.min}
        capacity={event.max}
      />
      <p className="typo-body text-muted-foreground">{text}</p>
      {/* No `items-start` here: the row is a size container, so it takes no
          width from its content, and a shrink-wrapped one hides the title. */}
      <div className="flex w-full flex-col rounded-lg border border-border px-4 pt-3 text-left">
        <div>
          <StatusBadge status={status} />
        </div>
        <RequestedEventRow event={event} />
      </div>
      {gearPrompt}
    </div>
  )
}
