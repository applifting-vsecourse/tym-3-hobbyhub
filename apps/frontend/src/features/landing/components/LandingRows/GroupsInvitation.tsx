import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { RosterSeats } from "@/components/hobbyhub/seats/RosterSeats"
import { Button } from "@/components/ui/button"

/** The landing page's invitation to groups, for a visitor (DESIGN.md's dashed accent surface). */
export function GroupsInvitation() {
  const { t } = useTranslation()
  return (
    <section
      aria-labelledby="groups-heading"
      className="flex reveal flex-col gap-3"
    >
      <h2
        id="groups-heading"
        className="typo-h3"
      >
        {t("landing.groups.title")}
      </h2>
      <div className="flex flex-col gap-6 rounded-xl border border-dashed border-primary bg-accent p-5 text-accent-foreground md:flex-row md:items-center md:justify-center md:gap-12 md:px-12 md:py-10">
        <div
          aria-hidden
          className="shrink-0"
        >
          <RosterSeats
            size="lg"
            isInviting
            taken={4}
            capacity={5}
          />
        </div>
        <div className="flex flex-col gap-3">
          <p className="typo-title">{t("landing.groups.seatTitle")}</p>
          <p className="max-w-xl typo-body">{t("landing.groups.text")}</p>
          <div className="pt-2 *:max-md:w-full">
            <Button asChild>
              <Link to={ROUTES.groups}>{t("landing.groups.browse")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
