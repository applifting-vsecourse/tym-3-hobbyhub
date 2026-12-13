import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"

import type { InterestedEvent } from "@/features/event/api/myEventsSchemas"
import { InterestedBadge } from "@/features/event/components/my-events/MyEventsOverview/InterestedBadge"

/**
 * #231: where a saved event stands, under its title. Still on: the person's
 * own application if they have one (the badge of "Přihlášky"), else whether it
 * can be joined (full, or how many seats are left), or that it is under way.
 * Over or called off: just that. #232: and that the person watches it for a
 * seat.
 */
export function InterestedBadges({ event, now }: { event: InterestedEvent; now: Date }) {
  const { t } = useTranslation()

  return event.state === "UPCOMING" && event.startAt > now && event.watchesFreeSpot ? (
    <div className="flex flex-wrap gap-2">
      <InterestedBadge
        event={event}
        now={now}
      />
      <StatusBadge status="neutral">{t("myEvents.interested.watching")}</StatusBadge>
    </div>
  ) : (
    <InterestedBadge
      event={event}
      now={now}
    />
  )
}
