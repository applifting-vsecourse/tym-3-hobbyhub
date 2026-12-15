import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"

import { ROUTES } from "@/app/routes"

import { legalSearchSchema } from "@/features/legal/api/legalSchemas"
import { LegalVersions } from "@/features/legal/components/LegalDocumentPage/LegalVersions"

const VERSIONS = [
  { version: "2027-02", effectiveFrom: "2027-02-01" },
  { version: "2026-12", effectiveFrom: "2026-12-12" },
]

// Not `renderWithRouter`: which link is the current page depends on the address.
async function renderAt(address: string, shown: string) {
  const rootRoute = createRootRoute()
  const termsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: ROUTES.terms,
    validateSearch: legalSearchSchema,
    component: () => (
      <LegalVersions
        route={ROUTES.terms}
        versions={VERSIONS}
        shown={shown}
      />
    ),
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([termsRoute]),
    history: createMemoryHistory({ initialEntries: [address] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
}

const currentPages = () =>
  screen.getAllByRole("link", { current: "page" }).map((link) => link.getAttribute("href"))

describe("LegalVersions", () => {
  it("marks only the valid version on the plain address", async () => {
    await renderAt("/terms", "2027-02")

    expect(currentPages()).toEqual(["/terms"])
  })

  it("marks only the older version on its address", async () => {
    await renderAt("/terms?version=2026-12", "2026-12")

    expect(currentPages()).toEqual(["/terms?version=2026-12"])
  })
})
