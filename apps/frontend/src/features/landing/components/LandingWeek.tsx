import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DayTile } from "@/components/hobbyhub/landing/DayTile"
import { WeekLayout } from "@/components/hobbyhub/landing/WeekLayout"
import { Button } from "@/components/ui/button"
import { capitalized } from "@/lib/text"
import { cn } from "@/lib/utils"

import type { LandingDay } from "@/features/landing/api/landingSchemas"
import { DayProgram } from "@/features/landing/components/LandingWeek/DayProgram"
import { HostDay } from "@/features/landing/components/LandingWeek/HostDay"
import { landingDate } from "@/features/landing/lib/landingLabels"
import { dateOfDay, dayNameOf, hostDayOf } from "@/features/landing/lib/landingWeek"

type LandingWeekProps = {
  days: readonly LandingDay[]
  selected: LandingDay
  onSelect: (day: LandingDay) => void
  /** YYYY-MM-DD in Prague. */
  today: string
}

/**
 * The week from today: its days as buttons, the program of the picked one, and
 * an invitation to host an event on a day nobody does yet. It ends with the way
 * to every event, whatever the day.
 */
export function LandingWeek({ days, selected, onSelect, today }: LandingWeekProps) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language
  const labelOf = (day: LandingDay, weekday: "short" | "long") =>
    day.date === today
      ? t("events.day.today")
      : capitalized(
          new Intl.DateTimeFormat(locale, { weekday }).format(dateOfDay(day.date)),
          locale,
        )
  const noteOf = (day: LandingDay) =>
    day.eventCount > 0
      ? t("landing.week.events", { count: day.eventCount })
      : t("landing.week.empty")
  const hostDay = hostDayOf(days, selected)

  return (
    <>
      <WeekLayout
        label={t("landing.week.label")}
        days={days.map((day) => (
          <DayTile
            key={day.date}
            label={labelOf(day, "long")}
            shortLabel={labelOf(day, "short")}
            dayOfMonth={dateOfDay(day.date).getDate()}
            note={noteOf(day)}
            name={`${landingDate(dateOfDay(day.date), locale)}, ${noteOf(day)}`}
            isEmpty={day.eventCount === 0}
            isSelected={day === selected}
            onSelect={() => onSelect(day)}
          />
        ))}
        program={<DayProgram day={selected} />}
        invitation={
          <HostDay
            day={hostDay}
            dayName={dayNameOf(hostDay.date, today)}
            // On a phone it would only stand between the program and the rest of
            // the page, so there it shows for a day that has no program.
            className={cn(selected.eventCount > 0 && "max-md:hidden")}
          />
        }
      />
      <div className="flex justify-center pt-6 md:pt-12">
        <Button
          asChild
          variant="outline"
          size="xl"
          className="max-md:w-full"
        >
          <Link to={ROUTES.events}>{t("landing.week.showAll")}</Link>
        </Button>
      </div>
    </>
  )
}
