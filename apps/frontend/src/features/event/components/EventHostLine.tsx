import { useTranslation } from "react-i18next"

import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import { eventHost, eventPrice } from "@/features/event/lib/eventLabels"

type EventHostLineProps = {
  event: Pick<
    EventListItem,
    "organizerName" | "isOrganizerPremium" | "group" | "contributionAmount"
  >
}

/**
 * Who runs the event and what a seat costs, for a row on a large screen:
 * "Pořádá Florbal Kobylisy · 150 Kč", with the premium medal after the
 * organizer's name. Where a group speaks for its event there is none: the
 * medal belongs to a person.
 */
export function EventHostLine({ event }: EventHostLineProps) {
  const { t, i18n } = useTranslation()

  return (
    <>
      {eventHost(t, event)}
      <NameMedal isPremium={event.group === null ? event.isOrganizerPremium : false} />
      {" · "}
      {eventPrice(t, event, i18n.language)}
    </>
  )
}
