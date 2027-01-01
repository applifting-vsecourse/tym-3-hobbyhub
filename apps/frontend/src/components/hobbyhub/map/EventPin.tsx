import { Crown } from "lucide-react"

import { ActivityIcon, isActivityKey } from "@/components/hobbyhub/activity/ActivityIcon"
import { cn } from "@/lib/utils"

export type EventPinState = "open" | "closed" | "selected"

type EventPinProps = {
  /** Key of the activity icon; an unknown key just shows no icon. */
  activity: string
  title: string
  /** How many seats are free, in short: "3 volná", "Plno". Empty once the event has started. */
  seatsLabel?: string
  /** `open`: there is a seat to take; `closed`: full or already started; `selected`: the one shown. */
  state: EventPinState
  /** Just the sport icon, for a crowded map; the name comes with a closer zoom. */
  isCompact?: boolean
  /** Promoted or topped; a small gold crown on the pin's corner. */
  isPromoted?: boolean
  className?: string
}

const STATE_CLASSES: Record<EventPinState, string> = {
  open: "bg-signal text-signal-foreground",
  // Its own hairline, or the quiet grey would get lost on the map.
  closed: "bg-muted text-muted-foreground ring-1 ring-border",
  // The heavy dark outline is its own, so it cannot be mistaken for a closed one.
  selected: "bg-background text-foreground ring-[3px] ring-foreground",
}

/**
 * Špendlík akce na mapě — a pill with the sport icon, the event's name and how
 * many seats are free, so a pin says what it is without being opened. Colour
 * says whether there is a seat to take (graphite), there is none (grey) or it
 * is the selected one (light, with a dark outline). A promoted or topped
 * event carries a small gold crown on its corner, the map's
 * `PromotedMark`. Wrap it in a button to make it interactive.
 */
export function EventPin({
  activity,
  title,
  seatsLabel,
  state,
  isCompact = false,
  isPromoted = false,
  className,
}: EventPinProps) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 items-center rounded-full shadow-float",
        isCompact ? "size-9 justify-center" : "max-w-64 gap-1.5 py-1 pr-3 pl-2",
        STATE_CLASSES[state],
        className,
      )}
    >
      {isActivityKey(activity) ? (
        <ActivityIcon
          activity={activity}
          className="size-5"
        />
      ) : null}
      {isCompact ? (
        // An unknown sport has no icon: its first letter stands in.
        isActivityKey(activity) ? null : (
          <span className="typo-label">{title.charAt(0)}</span>
        )
      ) : (
        <span className="truncate typo-label">{title}</span>
      )}
      {seatsLabel && !isCompact ? (
        <span
          className={cn(
            "shrink-0 typo-caption whitespace-nowrap",
            // The grey of a closed pin has no contrast to spare.
            state !== "closed" && "opacity-80",
          )}
        >
          {seatsLabel}
        </span>
      ) : null}
      {/* Decoration: the pin's button names the promotion in words. */}
      {isPromoted ? (
        <span
          aria-hidden
          className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-premium text-premium-foreground ring-2 ring-background"
        >
          <Crown className="size-3" />
        </span>
      ) : null}
    </span>
  )
}
