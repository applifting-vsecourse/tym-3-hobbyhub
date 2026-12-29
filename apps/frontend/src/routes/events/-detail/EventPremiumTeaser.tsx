import { missingCount } from "@/components/hobbyhub/seats/capacity"

import type { EventDetail } from "@/features/event/api/eventSchemas"
import { MissingPlayersTeaser } from "@/features/premium/components/teasers/MissingPlayersTeaser"

type EventPremiumTeaserProps = {
  readonly event: Pick<EventDetail, "takenCount" | "minParticipants" | "startAt">
  /** The rules let the page offer premium to its main organizer. */
  readonly hasPromotionTeaser: boolean
  readonly now: Date
}

/** What premium says under the roster card, to the main organizer: the event is missing players. */
export function EventPremiumTeaser({ event, hasPromotionTeaser, now }: EventPremiumTeaserProps) {
  if (!hasPromotionTeaser) return null
  return (
    <MissingPlayersTeaser
      missing={missingCount({ taken: event.takenCount, min: event.minParticipants })}
      startAt={event.startAt}
      now={now}
    />
  )
}
