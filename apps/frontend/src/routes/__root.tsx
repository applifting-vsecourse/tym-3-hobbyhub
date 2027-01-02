import type { QueryClient } from "@tanstack/react-query"
import { createRootRouteWithContext, Outlet, useLocation } from "@tanstack/react-router"

import "@/styles/global.css"

import { ChatLinkPreview } from "@/app/ChatLinkPreview"
import { ROUTES } from "@/app/routes"
import { Toaster } from "@/components/ui/sonner"
import { RootNotFound } from "@/routes/-root/RootNotFound"

import { useAccountLanguage } from "@/features/auth/hooks/useAccountLanguage"
import { useSession } from "@/features/auth/hooks/useSession"
import { ChatDock } from "@/features/chat/components/ChatDock"
import { CookieConsent } from "@/features/legal/components/CookieConsent"

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: RootComponent,
  // An unknown URL keeps the header and navigation. Deeper not-founds render
  // inside a layout that already has the shell (router's defaultNotFoundComponent).
  notFoundComponent: RootNotFound,
})

function RootComponent() {
  // A signed-in user gets the account's language on every page.
  useAccountLanguage()
  const { user } = useSession()
  const pathname = useLocation({ select: (location) => location.pathname })
  const isUnder = (path: string) => pathname === path || pathname.startsWith(`${path}/`)

  return (
    <>
      <Outlet />
      {/* ADR-0049: above the pages, so an open conversation outlives a page change. */}
      <ChatDock
        isEnabled={user !== null && !isUnder(ROUTES.admin)}
        isHidden={isUnder(ROUTES.messages) || isUnder(ROUTES.onboarding)}
        renderLinkPreview={(link, fallback) => (
          <ChatLinkPreview
            link={link}
            fallback={fallback}
          />
        )}
      />
      <CookieConsent />
      <Toaster
        richColors
        position="top-right"
      />
    </>
  )
}
