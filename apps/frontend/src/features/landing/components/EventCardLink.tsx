import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

/** A landing card that leads to its event, as a whole. */
export function EventCardLink({ eventId, children }: { eventId: string; children: ReactNode }) {
  return (
    <Link
      to="/events/$eventId"
      params={{ eventId }}
      className="group block h-full rounded-tile outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      {children}
    </Link>
  )
}
