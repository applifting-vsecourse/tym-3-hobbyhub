import { CardSeats } from "@/components/hobbyhub/cards/CardFoot/CardSeats"
import { ViewerStateBadge } from "@/components/hobbyhub/cards/CardFoot/ViewerStateBadge"
import type { LandingCardBase } from "@/components/hobbyhub/cards/landingCard"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"
import { cn } from "@/lib/utils"

/** The foot of a landing card: the roster, then the viewer's state or the free seats. */
export function CardFoot({
  taken,
  min,
  max,
  viewerState,
  className,
}: Pick<LandingCardBase, "taken" | "min" | "max" | "viewerState" | "className">) {
  return (
    // The seats keep their one line; when the words do not fit beside them
    // (a narrow card, a longer language), they move under the seats rather
    // than squeezing them or running out of the card.
    <div
      className={cn(
        "mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 pt-2",
        className,
      )}
    >
      <CardSeats
        taken={taken}
        min={min}
        max={max}
        className="shrink-0 flex-nowrap"
      />
      {viewerState ? (
        <ViewerStateBadge state={viewerState} />
      ) : (
        <FreeSeatsLabel
          taken={taken}
          max={max}
          className="whitespace-nowrap"
        />
      )}
    </div>
  )
}
