import { Link } from "@tanstack/react-router"
import { ChevronRight, HeartHandshake } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

/** #302: the way to Najdi parťáka from the friends. */
export function PartnerEntry() {
  const { t } = useTranslation()

  return (
    <Link
      to={ROUTES.partners}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-foreground hover:bg-accent"
    >
      <HeartHandshake
        aria-hidden
        className="size-6 shrink-0 text-primary"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="typo-label-lg">{t("partners.entry.title")}</span>
        <span className="typo-small text-muted-foreground">{t("partners.entry.text")}</span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground"
      />
    </Link>
  )
}
