import { CardSeats } from "@/components/hobbyhub/cards/CardFoot/CardSeats"
import { ViewerStateBadge } from "@/components/hobbyhub/cards/CardFoot/ViewerStateBadge"
import type { LandingCardBase } from "@/components/hobbyhub/cards/landingCard"
import { FreeSeatsLabel } from "@/components/hobbyhub/seats/FreeSeatsLabel"

/** The foot of a landing card: the roster, then the viewer's state or the free seats. */
export function CardFoot({
  taken,
  min,
  max,
  viewerState,
}: Pick<LandingCardBase, "taken" | "min" | "max" | "viewerState">) {
  return (
    // The seats keep their one line; when the words do not fit beside them
    // (a narrow card, a longer language), they move under the seats rather
    // than squeezing them or running out of the card.
    <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2">
      <CardSeats
        taken={taken}
        min={min}
        max={max}
      />
      <span className="ml-auto flex">
        {viewerState ? (
          <ViewerStateBadge state={viewerState} />
        ) : (
          <FreeSeatsLabel
            taken={taken}
            max={max}
          />
        )}
      </span>
    </div>
  )
}
