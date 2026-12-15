import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import type { LegalVersion } from "@/features/legal/api/legalSchemas"
import { formatLegalDate } from "@/features/legal/lib/legalDate"
import type { LegalRoute } from "@/features/legal/lib/legalRoute"

type LegalVersionsProps = {
  route: LegalRoute
  /** Every version valid so far, the one valid now first. */
  versions: LegalVersion[]
  /** The version on the page. */
  shown: string
}

/** Every version of the document, so a person finds the one they agreed to. */
export function LegalVersions({ route, versions, shown }: LegalVersionsProps) {
  const { t, i18n } = useTranslation()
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
        {t("legal.versions.title")}
      </h2>
      <ul className="flex flex-col">
        {versions.map(({ version, effectiveFrom }, index) => (
          <li key={version}>
            <Link
              to={route}
              // The valid version has the plain address.
              search={index === 0 ? {} : { version }}
              className={
                version === shown
                  ? "inline-flex min-h-11 items-center rounded-md typo-body text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
                  : "inline-flex min-h-11 items-center rounded-md typo-body text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
              }
              // Without these the plain address of the valid version counts as
              // the current page (aria-current) on an older version too.
              activeOptions={{ exact: true, includeSearch: true }}
            >
              {t(index === 0 ? "legal.versions.current" : "legal.versions.older", {
                version,
                date: formatLegalDate(effectiveFrom, i18n.language),
              })}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
