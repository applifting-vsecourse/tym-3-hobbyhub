import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type CookieBannerProps = {
  /** What each optional cookie is for, in words. */
  purposes: string[]
  onAccept: () => void
  onReject: () => void
  className?: string
}

/**
 * Cookie lišta (#2) — asks about the optional cookies. Refusing is as easy as
 * agreeing: two buttons of the same look and size, so neither is the screen's
 * primary action. Where it floats is the caller's job.
 */
export function CookieBanner({ purposes, onAccept, onReject, className }: CookieBannerProps) {
  const { t } = useTranslation()
  const titleId = useId()

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-float",
        className,
      )}
    >
      <h2
        id={titleId}
        className="typo-title"
      >
        {t("legal.cookies.title")}
      </h2>
      <p className="typo-body">{t("legal.cookies.description")}</p>
      <ul className="flex list-disc flex-col gap-1 pl-6 typo-body">
        {purposes.map((purpose) => (
          <li key={purpose}>{purpose}</li>
        ))}
      </ul>
      <Link
        to={ROUTES.privacy}
        className="inline-flex min-h-11 w-fit items-center rounded-md typo-small underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        {t("legal.cookies.more")}
      </Link>
      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onReject}
        >
          {t("legal.cookies.reject")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onAccept}
        >
          {t("legal.cookies.accept")}
        </Button>
      </div>
    </section>
  )
}
