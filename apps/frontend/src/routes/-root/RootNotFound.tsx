import { AppShell } from "@/app/AppShell"
import { NotFound } from "@/components/Error/NotFound"

export function RootNotFound() {
  return (
    <AppShell>
      <NotFound />
    </AppShell>
  )
}
