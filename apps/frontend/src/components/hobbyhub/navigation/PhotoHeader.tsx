import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { HeaderLogo } from "@/components/Header/HeaderLogo"
import { Button } from "@/components/ui/button"

type PhotoHeaderProps = {
  /** Slots for the same reason as in `Header`: what they show depends on the session. */
  nav: ReactNode
  search?: ReactNode
  notifications: ReactNode
  userMenu: ReactNode
}

/**
 * The header of the landing page: the logo, the search, the navigation and the actions of
 * `Header`, in white straight on the photo of `PhotoHero` under it. It scrolls
 * away with the photo, since below it white on nothing would not read. The
 * search moves to a line of its own where the navigation leaves it no room.
 */
export function PhotoHeader({ nav, search, notifications, userMenu }: PhotoHeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="absolute inset-x-0 top-0 z-40 on-photo">
      <div className="mx-auto flex w-full max-w-page flex-wrap items-center gap-4 px-page py-3.75 max-md:[--page-gutter:1.25rem] md:py-4.75 xl:flex-nowrap xl:gap-6">
        <HeaderLogo />
        {search ? (
          <div className="order-last w-full photo-paper md:max-w-xl xl:order-none xl:w-auto xl:min-w-0 xl:flex-1">
            {search}
          </div>
        ) : null}
        <div className="ml-auto flex items-center">{nav}</div>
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
