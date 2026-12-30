import type { ReactNode } from "react"
import { ExternalLink } from "lucide-react"
import { useTranslation } from "react-i18next"

type ShopLinkProps = {
  href: string
  children: ReactNode
}

/** The ad's text link out to the shop, in a new tab. */
export function ShopLink({ href, children }: ShopLinkProps) {
  const { t } = useTranslation()

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="inline-flex min-h-11 w-fit items-center rounded-sm py-2 typo-label text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <span>
        {/* The padding holds the icon's place next to the last word: a long name
            wraps, but never leaves the icon alone on a line. */}
        <span className="pr-6 underline underline-offset-4">{children}</span>
        <ExternalLink
          aria-hidden
          className="-ml-4 inline size-4 align-[-0.125em]"
        />
      </span>
      <span className="sr-only">{t("common.newWindow")}</span>
    </a>
  )
}
