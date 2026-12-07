import { Link } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PremiumButton } from "@/components/hobbyhub/PremiumButton"

/**
 * #302: the way to Najdi parťáka from the friends. Unlimited partners are
 * part of HobbyHub Premium, so the way in is `PremiumButton` (DESIGN.md), made
 * as tall as its two lines.
 */
export function PartnerEntry() {
  const { t } = useTranslation()

  return (
    <PremiumButton
      asChild
      className="h-auto min-h-14 w-full justify-start py-3 text-left whitespace-normal"
    >
      <Link to={ROUTES.partners}>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="typo-label-lg">{t("partners.entry.title")}</span>
          <span className="typo-small text-muted-foreground">{t("partners.entry.text")}</span>
        </span>
        <ChevronRight
          aria-hidden
          className="size-5 text-muted-foreground"
        />
      </Link>
    </PremiumButton>
  )
}
