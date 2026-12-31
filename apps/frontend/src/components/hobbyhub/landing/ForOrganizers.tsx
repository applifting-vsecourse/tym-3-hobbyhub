import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { NumberedStep } from "@/components/hobbyhub/landing/ForOrganizers/NumberedStep"
import { PlayingField } from "@/components/hobbyhub/landing/ForOrganizers/PlayingField"
import { Button } from "@/components/ui/button"

const STEPS = ["post", "confirm", "play"] as const

/**
 * The landing page's last word, to someone who hosts: a playing field with one
 * place still free, and the three steps that fill it. In the same solid
 * `primary` frame as "Jak to funguje", which says the same to someone who joins.
 */
export function ForOrganizers() {
  const { t } = useTranslation()

  return (
    <section
      aria-labelledby="organizer-heading"
      className="flex flex-wrap items-center justify-center gap-x-16 gap-y-8 rounded-frame border border-primary p-6 md:gap-y-10 md:p-14"
    >
      <PlayingField className="max-w-145 min-w-0 flex-[1_1_23.75rem] max-md:basis-full" />
      <div className="flex max-w-140 min-w-0 flex-[1.1_1_23.75rem] flex-col items-start gap-7 max-md:basis-full">
        <div className="flex flex-col gap-3">
          <h2
            id="organizer-heading"
            className="typo-section"
          >
            {t("landing.organizer.title")}
          </h2>
          <p className="typo-text text-muted-foreground">{t("landing.organizer.intro")}</p>
        </div>
        <ol className="flex flex-col gap-5">
          {STEPS.map((step, index) => (
            <NumberedStep
              key={step}
              number={index + 1}
              title={t(`landing.organizer.${step}.title`)}
              text={t(`landing.organizer.${step}.text`)}
            />
          ))}
        </ol>
        <Button
          asChild
          size="2xl"
          className="max-md:w-full"
        >
          <Link to={ROUTES.newEvent}>{t("hobbyhub.nav.add")}</Link>
        </Button>
      </div>
    </section>
  )
}
