import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

/** From Soukromí to Najdi parťáka, which keeps its own settings: whether I am found, and with my gender. */
export function PartnerSettingsLink() {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col items-start gap-2 border-t border-border pt-8"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("partners.title")}
      </h2>
      <p className="typo-small text-muted-foreground">{t("partners.settingsLink.description")}</p>
      <Button
        asChild
        variant="link"
        className="px-0 has-[>svg]:px-0"
      >
        <Link to={ROUTES.partners}>
          {t("partners.settingsLink.action")}
          <ChevronRight aria-hidden />
        </Link>
      </Button>
    </section>
  )
}
