import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** In place of the next event while nothing is ahead: the two ways to have one. */
export function NoNextEvent() {
  const { t } = useTranslation()

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-dashed border-primary p-4 md:p-8">
      <div className="flex flex-col gap-1">
        <h2 className="typo-h2 text-foreground">{t("myEvents.none.title")}</h2>
        <p className="typo-body text-muted-foreground">{t("myEvents.none.description")}</p>
      </div>
      <div className="flex flex-wrap gap-3 *:max-md:flex-1">
        <Button asChild>
          <Link to={ROUTES.events}>{t("myEvents.none.find")}</Link>
        </Button>
        <Button
          asChild
          variant="outline"
        >
          <Link to={ROUTES.newEvent}>{t("myEvents.none.add")}</Link>
        </Button>
      </div>
    </section>
  )
}
