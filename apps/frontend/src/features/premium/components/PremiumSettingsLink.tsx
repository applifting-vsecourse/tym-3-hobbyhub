import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/premium/PremiumButton"
import { cn } from "@/lib/utils"

/** #297: the way to the user's premium from Nastavení and from the profile. */
export function PremiumSettingsLink({ className }: { className?: string }) {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex flex-col items-start gap-4 border-t border-border pt-8", className)}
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
      <PremiumButton
        asChild
        hasHint={false}
      >
        <Link to={ROUTES.premium}>{t("premium.settings.manage")}</Link>
      </PremiumButton>
    </section>
  )
}
