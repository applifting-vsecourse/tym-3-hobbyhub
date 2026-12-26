import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Logo } from "@/components/hobbyhub/Logo"
import { ThemeChoice } from "@/components/hobbyhub/navigation/ThemeChoice"
import { cn } from "@/lib/utils"

// The footer's columns of links; each heads its own list.
const COLUMNS = [
  {
    titleKey: "footer.discover",
    basisClass: "flex-[1_1_10rem]",
    links: [
      { to: ROUTES.events, labelKey: "hobbyhub.nav.discover" },
      { to: ROUTES.groups, labelKey: "hobbyhub.nav.groups" },
      { to: ROUTES.newEvent, labelKey: "hobbyhub.nav.add" },
    ],
  },
  {
    titleKey: "footer.about",
    basisClass: "flex-[1_1_13.75rem]",
    links: [
      { to: ROUTES.terms, labelKey: "legal.terms.title" },
      { to: ROUTES.privacy, labelKey: "legal.privacy.title" },
      { to: ROUTES.safety, labelKey: "safety.title" },
    ],
  },
] as const

const linkClass =
  "inline-flex min-h-11 w-fit items-center rounded-md typo-action font-normal text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring md:min-h-0 md:py-1.5"

/**
 * Patička — the wordmark and one line on what the app is for, the
 * public places in columns, and Nastavení: the language and the appearance,
 * for everyone (the header has no switchers). A bar with the copyright closes
 * the page.
 *
 * `language` is the language switch, a slot because whether a choice
 * is saved to the account depends on the session, which `components/` does not
 * know.
 */
export function Footer({ language }: { language?: ReactNode }) {
  const { t } = useTranslation()
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto flex w-full max-w-page flex-col gap-10 px-page pt-10 pb-8 max-md:[--page-gutter:1.25rem] md:pt-14 md:pb-10">
        <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
          <div className="flex min-w-0 flex-[2_1_18.75rem] flex-col gap-3.5">
            <Link
              to={ROUTES.home}
              className="w-fit rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <Logo
                variant="wordmark"
                className="h-7"
              />
            </Link>
            <p className="max-w-[25em] typo-text leading-normal text-muted-foreground">
              {t("footer.tagline")}
            </p>
          </div>
          {/* One navigation landmark for the page's end, its columns inside. */}
          <nav
            aria-label={t("footer.label")}
            className="flex min-w-0 flex-[2_1_26.75rem] flex-wrap gap-x-12 gap-y-8"
          >
            {COLUMNS.map(({ titleKey, basisClass, links }) => (
              <div
                key={titleKey}
                className={cn("flex flex-col gap-3", basisClass)}
              >
                <h2 className="typo-action text-foreground">{t(titleKey)}</h2>
                <ul className="flex flex-col md:gap-1.5">
                  {links.map(({ to, labelKey }) => (
                    <li key={to}>
                      <Link
                        to={to}
                        className={linkClass}
                      >
                        {t(labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="flex min-w-0 flex-[1_1_23.75rem] flex-col items-start gap-3">
            <h2 className="mb-1.5 typo-action text-foreground">{t("footer.settings")}</h2>
            {/* The toggles carry their own names; the captions are for the eye. */}
            {language ? (
              <div className="flex flex-col items-start gap-1.5">
                <p
                  aria-hidden
                  className="typo-note text-muted-foreground"
                >
                  {t("footer.language")}
                </p>
                {language}
              </div>
            ) : null}
            <div className="flex flex-col items-start gap-1.5">
              <p
                aria-hidden
                className="typo-note text-muted-foreground"
              >
                {t("settings.theme.label")}
              </p>
              <ThemeChoice />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-hairline pt-6 typo-note text-muted-foreground">
          <p>{t("footer.copyright", { year })}</p>
          <p>{t("footer.madeIn")}</p>
        </div>
      </div>
    </footer>
  )
}
