import type { QueryClient } from "@tanstack/react-query"
import { createRootRouteWithContext, Outlet } from "@tanstack/react-router"

import "@/styles/global.css"

import { Toaster } from "@/components/ui/sonner"
import { RootNotFound } from "@/routes/-root/RootNotFound"

import { useAccountLanguage } from "@/features/auth/hooks/useAccountLanguage"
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
  // #262: a signed-in user gets the account's language on every page.
  useAccountLanguage()

  return (
    <>
      <Outlet />
      <CookieConsent />
      <Toaster
        richColors
        position="top-right"
      />
    </>
  )
}
