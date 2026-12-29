import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { AgendaRow } from "@/components/hobbyhub/landing/AgendaRow"
import { NameMedal } from "@/components/hobbyhub/premium/NameMedal"

import type { LandingDay } from "@/features/landing/api/landingSchemas"
import {
  landingCardOf,
  landingDate,
  landingDetails,
  landingSeats,
  landingTime,
} from "@/features/landing/lib/landingLabels"
import { dateOfDay } from "@/features/landing/lib/landingWeek"

/** What is on that day: the first few events, and a link to all when there are more. */
export function DayProgram({ day }: { day: LandingDay }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language

  return (
    <div className="flex min-w-0 flex-col md:flex-[1.5_1_32.5rem]">
      <h2 className="pb-6 typo-section-lg max-md:sr-only">
        {landingDate(dateOfDay(day.date), locale)}
      </h2>
      {day.events.length > 0 ? (
        <ul className="flex flex-col md:border-b md:border-hairline">
          {day.events.map((event) => (
            <li
              key={event.id}
              className="border-t border-hairline"
            >
              <Link
                to="/events/$eventId"
                params={{ eventId: event.id }}
                className="group block rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <AgendaRow
                  {...landingCardOf(event)}
                  time={landingTime(event.startAt, locale)}
                  details={
                    // The organizer comes last in the line, so the medal is by their name.
                    <>
                      {landingDetails(t, event, locale)}
                      <NameMedal isPremium={event.isOrganizerPremium} />
                    </>
                  }
                  seats={landingSeats(t, event)}
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-hairline pt-6 typo-body text-muted-foreground max-md:hidden">
          {t("landing.week.nothing")}
        </p>
      )}
      {day.eventCount > day.events.length ? (
        <Link
          to={ROUTES.events}
          search={{ from: day.date, to: day.date, free: true }}
          className="flex min-h-11 w-fit items-center rounded-md typo-label-lg text-highlight outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring md:mt-4"
        >
          {t("landing.week.all", { count: day.eventCount })}
        </Link>
      ) : null}
    </div>
  )
}
