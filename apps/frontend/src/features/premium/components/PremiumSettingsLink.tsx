import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** #297: the way from Nastavení to the user's premium. */
export function PremiumSettingsLink() {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col items-start gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("premium.settings.title")}
        </h2>
        <p className="typo-small text-muted-foreground">{t("premium.settings.description")}</p>
      </div>
      <Button
        asChild
        variant="outline"
      >
        <Link to={ROUTES.premium}>{t("premium.settings.manage")}</Link>
      </Button>
    </section>
  )
}
