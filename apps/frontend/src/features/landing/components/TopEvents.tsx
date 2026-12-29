import { useTranslation } from "react-i18next"

import { OrganizerCard } from "@/components/hobbyhub/cards/OrganizerCard"
import { CardStrip } from "@/components/hobbyhub/landing/CardStrip"
import { LandingSection } from "@/components/hobbyhub/landing/LandingSection"

import type { LandingRow } from "@/features/landing/api/landingSchemas"
import { EventCardLink } from "@/features/landing/components/EventCardLink"
import { LoadError } from "@/features/landing/components/LoadError"
import { landingCardOf, landingDay, landingTime } from "@/features/landing/lib/landingLabels"

type TopEventsProps = {
  row: LandingRow
  onRetry: () => void
  now: Date
}

/** "Top akce": the fullest events with the best rated organizers. */
export function TopEvents({ row, onRetry, now }: TopEventsProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  if (row.status === "ok" && row.events.length === 0) return null

  return (
    <LandingSection
      headingId="top-heading"
      title={t("landing.top.title")}
      text={t("landing.top.text")}
    >
      {row.status === "error" ? (
        <LoadError
          title={t("landing.rowError")}
          onRetry={onRetry}
        />
      ) : (
        <CardStrip
          layout="grid"
          cards={row.events.map((event) => ({
            id: event.id,
            card: (
              <EventCardLink eventId={event.id}>
                <OrganizerCard
                  {...landingCardOf(event)}
                  when={`${landingDay(t, event.startAt, now, locale)} · ${landingTime(event.startAt, locale)}`}
                  organizerName={event.organizerName}
                  isOrganizerPremium={event.isOrganizerPremium}
                  className="transition-colors group-hover:border-primary"
                />
              </EventCardLink>
            ),
          }))}
        />
      )}
    </LandingSection>
  )
}
