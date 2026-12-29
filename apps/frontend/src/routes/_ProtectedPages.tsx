import { createFileRoute, Outlet } from "@tanstack/react-router"

import { AppShell } from "@/app/AppShell"
import { Seo } from "@/components/Seo"

import { requireSession } from "@/features/auth/lib/requireSession"

export const Route = createFileRoute("/_ProtectedPages")({
  loader: requireSession,
  component: Layout,
})

function Layout() {
  return (
    <>
      <Seo />
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  )
}
