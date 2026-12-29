import { missingCount } from "@/components/hobbyhub/seats/capacity"

import type { WatchedEvent } from "@/features/event-interest/api/eventInterest"
import type { EventDetail } from "@/features/event/api/eventSchemas"
import { WatchLimitNotice } from "@/features/premium/components/limits/WatchLimitNotice"
import { MissingPlayersTeaser } from "@/features/premium/components/teasers/MissingPlayersTeaser"

type EventPremiumTeaserProps = {
  readonly event: Pick<EventDetail, "takenCount" | "minParticipants" | "startAt">
  /** The rules let the page offer premium to its main organizer. */
  readonly hasPromotionTeaser: boolean
  /** What the person watches, when that kept them from watching this event too. */
  readonly watchedElsewhere: WatchedEvent[] | null
  readonly onWatchInsteadOf: (eventId: string) => void
  readonly now: Date
}

/**
 * What premium says under the roster card: to its main organizer that the event
 * is missing players, to someone else that they watch another event. Never both,
 * an organizer has nothing to watch.
 */
export function EventPremiumTeaser({
  event,
  hasPromotionTeaser,
  watchedElsewhere,
  onWatchInsteadOf,
  now,
}: EventPremiumTeaserProps) {
  if (watchedElsewhere) {
    return (
      <WatchLimitNotice
        watched={watchedElsewhere}
        onSwap={onWatchInsteadOf}
      />
    )
  }
  if (!hasPromotionTeaser) return null
  return (
    <MissingPlayersTeaser
      missing={missingCount({ taken: event.takenCount, min: event.minParticipants })}
      startAt={event.startAt}
      now={now}
    />
  )
}
