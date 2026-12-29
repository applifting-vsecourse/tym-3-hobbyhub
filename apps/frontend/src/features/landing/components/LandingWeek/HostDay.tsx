import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { HostInvitation } from "@/components/hobbyhub/landing/HostInvitation"
import { Button } from "@/components/ui/button"
import { capitalized } from "@/lib/text"
import { cn } from "@/lib/utils"

import type { LandingDay } from "@/features/landing/api/landingSchemas"
import { landingDate } from "@/features/landing/lib/landingLabels"
import { dateOfDay, type DayName } from "@/features/landing/lib/landingWeek"

type HostDayProps = {
  day: LandingDay
  dayName: DayName
  className?: string
}

/** "V pátek zatím nikdo nezve. Začni ty.": the way to a new event with the day filled in. */
export function HostDay({ day, dayName, className }: HostDayProps) {
  const { t, i18n } = useTranslation()
  const onDay = t(`landing.days.${dayName}.on`)
  const names = {
    onDay,
    onDayCapitalized: capitalized(onDay, i18n.language),
    toDay: t(`landing.days.${dayName}.to`),
  }

  return (
    <div className={cn("min-w-0 md:flex-[1_1_21.25rem] md:self-start", className)}>
      <HostInvitation
        day={landingDate(dateOfDay(day.date), i18n.language)}
        title={t(day.eventCount > 0 ? "landing.host.titleBusy" : "landing.host.title", names)}
        text={t("landing.host.text")}
        action={
          <Button
            asChild
            size="xl"
            variant="outline"
            className="border-highlight text-highlight"
          >
            <Link
              to={ROUTES.newEvent}
              search={{ date: day.date }}
            >
              {t("landing.host.action", names)}
            </Link>
          </Button>
        }
      />
    </div>
  )
}
