import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { HeaderLogo } from "@/components/Header/HeaderLogo"
import { Button } from "@/components/ui/button"

type PhotoHeaderProps = {
  /** Slots for the same reason as in `Header`: what they show depends on the session. */
  nav: ReactNode
  /** A visitor's way in, before "Přidat akci"; nothing for someone signed in. */
  signIn?: ReactNode
  notifications: ReactNode
  userMenu: ReactNode
}

/**
 * The header of the landing page: the logo, the navigation and the actions of
 * `Header` on a white bar that lies on the photo of `PhotoHero`, the same in
 * both themes. It scrolls away with the photo.
 */
export function PhotoHeader({ nav, signIn, notifications, userMenu }: PhotoHeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="absolute inset-x-0 top-0 z-40">
      <div className="mx-auto w-full max-w-page px-page pt-3 max-md:[--page-gutter:1.25rem] md:pt-5">
        <div className="flex min-h-14 items-center gap-7 rounded-tile bg-card py-1.5 pr-2 pl-4 text-foreground photo-paper md:min-h-16 md:py-2.5 md:pr-3 md:pl-6">
          <HeaderLogo />
          {nav}
          <div className="ml-auto flex items-center gap-2">
            {signIn ? <div className="flex items-center max-md:pr-2 md:pr-3">{signIn}</div> : null}
            <Button
              asChild
              className="px-4.5 not-last:mr-2 max-md:hidden"
            >
              <Link to={ROUTES.newEvent}>{t("hobbyhub.nav.add")}</Link>
            </Button>
            {notifications}
            {userMenu}
          </div>
        </div>
      </div>
    </header>
  )
}
