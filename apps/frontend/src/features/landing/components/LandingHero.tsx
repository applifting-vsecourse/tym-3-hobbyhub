import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import heroPhoto from "@/assets/event-photos/volejbal.jpg"
import { FlipDay } from "@/components/hobbyhub/landing/FlipDay"
import { PhotoHero } from "@/components/hobbyhub/landing/PhotoHero"

import type { LandingDay } from "@/features/landing/api/landingSchemas"
import { dayNameOf, introDaysOf } from "@/features/landing/lib/landingWeek"

type LandingHeroProps = {
  days: readonly LandingDay[]
  /** The day of the title; undefined until the week loads, then it is "dnes". */
  selected: LandingDay | undefined
  /** YYYY-MM-DD in Prague. */
  today: string
  /** The event search under the title. */
  search: ReactNode
}

export function LandingHero({ days, selected, today, search }: LandingHeroProps) {
  const { t } = useTranslation()
  const dayName = selected ? dayNameOf(selected.date, today) : "today"
  const intro = selected
    ? introDaysOf(days, selected, today).map((day) =>
        t(`landing.days.${dayNameOf(day.date, today)}.question`),
      )
    : null

  return (
    <PhotoHero
      photo={{ src: heroPhoto, alt: t("landing.hero.photoAlt") }}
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
      text={t("landing.hero.text")}
      search={search}
    />
  )
}
