import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

// A name, the same in every language.
const BRAND = "HobbyHub"

type PhotoHeaderProps = {
  /** Slots for the same reason as in `Header`: what they show depends on the session. */
  nav: ReactNode
  notifications: ReactNode
  userMenu: ReactNode
}

/**
 * The header of the landing page: the name, the navigation and the actions of
 * `Header`, in white straight on the photo of `PhotoHero` under it. It scrolls
 * away with the photo, since below it white on nothing would not read.
 */
export function PhotoHeader({ nav, notifications, userMenu }: PhotoHeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="absolute inset-x-0 top-0 z-40 on-photo">
      <div className="mx-auto flex w-full max-w-page items-center gap-4 px-page py-3.75 max-md:[--page-gutter:1.25rem] md:py-4.75 lg:gap-8">
        <Link
          to={ROUTES.home}
          className="rounded-md font-heading text-[1.375rem] font-bold tracking-[-0.02em] outline-none focus-visible:ring-[3px] focus-visible:ring-ring md:text-2xl"
        >
          {BRAND}
        </Link>
        <div className="flex min-w-0 grow items-center lg:[&>nav]:gap-7">{nav}</div>
        <Button
          asChild
          variant="outline"
          className="h-10.5 px-4.5 text-[0.9375rem] max-md:hidden"
        >
          <Link to={ROUTES.newEvent}>{t("hobbyhub.nav.add")}</Link>
        </Button>
        {notifications}
        {userMenu}
      </div>
    </header>
  )
}
