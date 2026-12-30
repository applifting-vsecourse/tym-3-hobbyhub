import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

type SafetyLinkProps = {
  /** Keeps what is half-typed on the page: the advice opens in a new tab. */
  isInNewTab?: boolean
}

/** To the advice on meeting safely, from wherever someone is about to meet people. */
export function SafetyLink({ isInNewTab = false }: SafetyLinkProps) {
  const { t } = useTranslation()

  return (
    <Link
      to={ROUTES.safety}
      target={isInNewTab ? "_blank" : undefined}
      className="inline-flex min-h-11 w-fit items-center rounded-md typo-small text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      {t("safety.linkLabel")}
      {isInNewTab ? <span className="sr-only"> {t("common.newWindow")}</span> : null}
    </Link>
  )
}
