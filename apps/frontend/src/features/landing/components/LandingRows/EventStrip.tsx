import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { cn } from "@/lib/utils"

import type { LandingEvent } from "@/features/landing/api/landingSchemas"

/**
 * The events of a row. A phone swipes through them in one strip with the next
 * card peeking in (the landing rows are DESIGN.md's carousel exception); from
 * `md` a grid, four across on a large screen.
 */
export function EventStrip({
  events,
  card,
}: {
  events: LandingEvent[]
  card: (event: LandingEvent) => ReactNode
}) {
  return (
    <ul className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:snap-none md:grid-cols-2 md:gap-4 md:overflow-visible md:pb-0 xl:grid-cols-4 2xl:grid-cols-5">
      {events.map((event, index) => (
        <li
          key={event.id}
          // Five fill a row only on a large screen; two or four columns show four.
          className={cn(
            "w-[85%] shrink-0 snap-start md:w-auto md:shrink",
            index >= 4 && "md:max-2xl:hidden",
          )}
        >
          <Link
            to="/events/$eventId"
            params={{ eventId: event.id }}
            className="group block h-full rounded-xl transition-transform duration-200 ease-out outline-none focus-visible:ring-[3px] focus-visible:ring-ring motion-safe:hover:-translate-y-0.5"
          >
            {card(event)}
          </Link>
        </li>
      ))}
    </ul>
  )
}
