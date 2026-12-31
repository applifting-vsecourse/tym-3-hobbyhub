import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"

/** The column of the page of premium for a member, and until it is known who came. */
export function PageColumn({ children }: { children: ReactNode }) {
  const { t } = useTranslation()

  return (
    <div className="mx-auto w-full max-w-column-6xl px-page py-6 md:py-12">
      <BackLink
        to={ROUTES.settings}
        label={t("premium.back")}
      />
      <div className="flex flex-col gap-12">{children}</div>
    </div>
  )
}
