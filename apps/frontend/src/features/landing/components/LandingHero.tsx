import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import heroPhoto from "@/assets/event-photos/volejbal.jpg"
import { FlipDay } from "@/components/hobbyhub/landing/FlipDay"
import { PhotoHero } from "@/components/hobbyhub/landing/PhotoHero"
import { Button } from "@/components/ui/button"
import { useNow } from "@/hooks/useNow"

import type { LandingDay } from "@/features/landing/api/landingSchemas"
import { landingDate, landingTime } from "@/features/landing/lib/landingLabels"
import { dayNameOf, introDaysOf, WEEK_ID } from "@/features/landing/lib/landingWeek"

type LandingHeroProps = {
  days: readonly LandingDay[]
  /** The day of the title; undefined until the week loads, then it is "dnes". */
  selected: LandingDay | undefined
  /** YYYY-MM-DD in Prague. */
  today: string
}

/** "Co děláš ve čtvrtek?": the page's `h1`, asking about the day picked under it. */
export function LandingHero({ days, selected, today }: LandingHeroProps) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  const dayName = selected ? dayNameOf(selected.date, today) : "today"
  const intro = selected
    ? introDaysOf(days, selected, today).map((day) =>
        t(`landing.days.${dayNameOf(day.date, today)}.question`),
      )
    : null

  return (
    <PhotoHero
      photo={{ src: heroPhoto, alt: t("landing.hero.photoAlt") }}
      kicker={`${landingDate(now, i18n.language)} · ${landingTime(now, i18n.language)}`}
      title={
        <>
          {t("landing.hero.title")}
          <br />
          <FlipDay
            day={t(`landing.days.${dayName}.question`)}
            intro={intro}
          />
        </>
      }
    >
      <p className="typo-lead md:hidden">{t("landing.hero.textShort")}</p>
      {/* The line break before the last words is in the translation. */}
      <p className="max-w-[24em] typo-lead whitespace-pre-line max-md:hidden">
        {t("landing.hero.text")}
      </p>
      <Button
        asChild
        size="2xl"
        className="bg-photo-foreground text-photo-ink hover:bg-photo-foreground/90 focus-visible:ring-photo-accent max-md:w-full"
      >
        <a href={`#${WEEK_ID}`}>
          {t("landing.hero.seeDay", { day: t(`landing.days.${dayName}.to`) })}
        </a>
      </Button>
      <Link
        to={ROUTES.newEvent}
        className="rounded-md typo-action font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-photo-foreground max-md:hidden"
      >
        {t("landing.hero.host")}
      </Link>
    </PhotoHero>
  )
}
