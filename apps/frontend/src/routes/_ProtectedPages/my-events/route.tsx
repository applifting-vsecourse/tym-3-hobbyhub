import { createFileRoute, Outlet } from "@tanstack/react-router"

import { SavedRemovalProvider } from "./-shared/SavedRemovalProvider"

export const Route = createFileRoute("/_ProtectedPages/my-events")({
  component: MyEventsLayout,
})

// Nothing of its own on the screen: what the pages of Moje akce keep between them.
function MyEventsLayout() {
  return (
    <SavedRemovalProvider>
      <Outlet />
    </SavedRemovalProvider>
  )
}
