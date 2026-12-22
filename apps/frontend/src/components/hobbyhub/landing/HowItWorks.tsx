import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Step } from "@/components/hobbyhub/landing/HowItWorks/Step"
import { TakenSeats } from "@/components/hobbyhub/landing/HowItWorks/TakenSeats"
import { ActivityAvatar, type AvatarKind } from "@/components/hobbyhub/profile/ActivityAvatar"
import { Button } from "@/components/ui/button"

const CREW: AvatarKind[] = ["basketbalista", "bezec", "florbalista", "hrac-her"]

/**
 * "Jak to funguje": a stop in the middle of the page, framed by a solid
 * `primary` line (the dashed one is the invitation to groups). The three steps
 * follow one dashed line: a free seat, the viewer's own seat, the crew that stays.
 */
export function HowItWorks() {
  const { t } = useTranslation()
  const steps: { key: "find" | "join" | "crew"; picture: ReactNode }[] = [
    {
      key: "find",
      picture: (
        <>
          <TakenSeats />
          <span className="size-6 rounded-full border-2 border-input" />
        </>
      ),
    },
    {
      key: "join",
      picture: (
        <>
          <TakenSeats />
          <ActivityAvatar
            avatar="florbalista"
            className="size-7 border-2 border-background"
          />
          <span className="flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 typo-small leading-tight font-semibold text-success-ink">
            <Check
              strokeWidth={3}
              className="size-3"
            />
            {t("landing.how.join.badge")}
          </span>
        </>
      ),
    },
    {
      key: "crew",
      picture: (
        <>
          <span className="flex -space-x-1">
            {CREW.map((kind) => (
              <ActivityAvatar
                key={kind}
                avatar={kind}
                className="size-9 border-2 border-background"
              />
            ))}
          </span>
          <span className="ml-1.5 rounded-full bg-muted px-3 py-1 typo-small leading-tight font-medium text-foreground">
            {t("landing.how.crew.badge")}
          </span>
        </>
      ),
    },
  ]

  return (
    <section
      aria-labelledby="how-heading"
      className="flex flex-wrap items-center gap-7 rounded-frame border border-primary p-6 md:gap-14 md:p-14"
    >
      <div className="flex min-w-0 flex-[1_1_18.75rem] flex-col items-start gap-4 max-md:basis-full">
        <h2
          id="how-heading"
          className="typo-frame"
        >
          {t("landing.how.title")}
        </h2>
        <p className="typo-body-lg text-muted-foreground">{t("landing.how.intro")}</p>
        <Button
          asChild
          size="xl"
        >
          <Link to={ROUTES.events}>{t("landing.actions.find")}</Link>
        </Button>
      </div>
      <ol className="flex min-w-0 flex-[1.3_1_18.75rem] flex-col max-md:basis-full">
        {steps.map(({ key, picture }, index) => (
          <Step
            key={key}
            number={index + 1}
            title={t(`landing.how.${key}.title`)}
            text={t(`landing.how.${key}.text`)}
            picture={picture}
            isLast={index === steps.length - 1}
          />
        ))}
      </ol>
    </section>
  )
}
