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
      className="inline-flex h-11 w-fit items-center gap-2 rounded-sm typo-label whitespace-nowrap text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <span className="underline underline-offset-4">{children}</span>
      <ExternalLink
        aria-hidden
        className="size-4 shrink-0"
      />
      <span className="sr-only">{t("common.newWindow")}</span>
    </a>
  )
}
