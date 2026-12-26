import type { ReactNode } from "react"

import { HeaderLogo } from "@/components/Header/HeaderLogo"

type HeaderProps = {
  // Auth-aware menu (sign-in CTA / user dropdown). Passed as a slot so
  // `components/` doesn't have to import from `features/auth`.
  userMenu: ReactNode
  // Main navigation (desktop) and the actions next to the switchers ("Přidat akci").
  // Slots for the same reason: whether they show depends on the session.
  nav?: ReactNode
  actions?: ReactNode
  // The notification bell next to the user menu, for a signed-in user.
  // A slot for the same reason as `userMenu`.
  notifications?: ReactNode
  // The language and theme switchers, for the administration only. The
  // app keeps them in Nastavení and the language also in the footer.
  switchers?: ReactNode
}

/**
 * The same width and height on every page, with the navigation anchored to
 * the right-hand group. The landing page has `PhotoHeader` in its place.
 */
export function Header({ userMenu, nav, actions, notifications, switchers }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-page items-center gap-2 px-page sm:gap-4 md:h-16">
        <HeaderLogo />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {nav}
          {actions}
          {switchers}
          {notifications}
          {userMenu}
        </div>
      </div>
    </header>
  )
}
