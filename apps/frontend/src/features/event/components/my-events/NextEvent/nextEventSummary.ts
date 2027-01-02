import type { TFunction } from "i18next"

import {
  freeCount,
  LAST_SEATS,
  missingCount,
  type SeatsPhase,
} from "@/components/hobbyhub/seats/capacity"

import type { EventListItem } from "@/features/event/api/eventSchemas"

/**
 * The seats of the next event in words. Its host reads how it stands against the
 * minimum, who goes reads how many go and what is left, as elsewhere. Once it
 * runs, only who is there matters.
 */
export function nextEventSummary(
  t: TFunction,
  { takenCount: taken, minParticipants: min, maxParticipants: max }: EventListItem,
  { isHost, phase }: { isHost: boolean; phase: SeatsPhase },
): string {
  const free = freeCount({ taken, max })
  const isOpen = phase === "upcoming"

  if (isHost) {
    if (isOpen && free === 0) return t("hobbyhub.capacity.summaryFull", { taken, total: max })
    const summary = t("hobbyhub.capacity.summary", { taken, total: max })
    const missing = missingCount({ taken, min })
    return isOpen
      ? `${summary}, ${
          missing > 0
            ? t("hobbyhub.capacity.missingToMinimum", { count: missing })
            : t("hobbyhub.capacity.minimumReached")
        }`
      : summary
  }

  const going = t("myEvents.next.going", { count: taken })
  if (!isOpen) return going
  return `${going}, ${
    free === 0
      ? t("myEvents.next.full")
      : t(free <= LAST_SEATS ? "myEvents.next.lastSeats" : "myEvents.next.freeSeats", {
          count: free,
        })
  }`
}
