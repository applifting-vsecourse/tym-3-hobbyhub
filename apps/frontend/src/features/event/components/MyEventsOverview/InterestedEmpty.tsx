import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** #231: what the "Zajímá mě" list is for, while nothing is on it. */
export function InterestedEmpty() {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col items-start gap-3">
      <h2 className="typo-h3 text-foreground">{t("myEvents.interested.empty.title")}</h2>
      <p className="max-w-prose typo-body text-muted-foreground">
        {t("myEvents.interested.empty.description")}
      </p>
      <Button
        asChild
        variant="outline"
        className="w-full sm:w-auto"
      >
        <Link to={ROUTES.events}>{t("myEvents.interested.empty.find")}</Link>
      </Button>
    </div>
  )
}
