import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

const LINKS = [
  { to: ROUTES.terms, labelKey: "legal.terms.title" },
  { to: ROUTES.privacy, labelKey: "legal.privacy.title" },
  { to: ROUTES.safety, labelKey: "safety.title" },
] as const

/**
 * The legal documents from Nastavení. The footer with the same links is
 * only on the landing page and on the documents themselves.
 */
export function LegalLinksSection() {
  const { t } = useTranslation()
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2 border-t border-border pt-8"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("legal.settings.title")}
      </h2>
      <ul className="flex flex-col">
        {LINKS.map(({ to, labelKey }) => (
          <li key={to}>
            <Link
              to={to}
              className="inline-flex min-h-11 items-center rounded-md typo-body text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              {t(labelKey)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
