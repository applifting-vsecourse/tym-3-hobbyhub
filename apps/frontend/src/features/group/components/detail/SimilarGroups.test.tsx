import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { api } from "@/lib/api-client"

import { SimilarGroups } from "@/features/group/components/detail/SimilarGroups"

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn() } }))

const item = (id: string, name: string) => ({
  id,
  name,
  description: "Hrajeme každý čtvrtek.",
  locationName: "Praha 8",
  usualSchedule: null,
  tagline: null,
  visibility: "PUBLIC",
  status: "ACTIVE",
  createdAt: "2026-01-01T12:00:00.000Z",
  activity: { id: "a1", name: "Florbal", icon: "florbal" },
  memberCount: 14,
  isActive: false,
  approvalMode: "APPROVAL",
  meetingDays: [],
  latitude: null,
  longitude: null,
  nextEvent: null,
})

const respondWith = (items: unknown[]) =>
  vi.mocked(api.get).mockReturnValue({ json: () => Promise.resolve({ items }) } as never)

// Cards are router <Link>s, so they need a router around them.
const renderIt = () => {
  const rootRoute = createRootRoute({
    component: () => (
      <SimilarGroups
        groupId="g1"
        viewerId="u1"
        activityLabel={(activity) => activity.name}
      />
    ),
  })
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={createRouter({ routeTree: rootRoute })} />
    </QueryClientProvider>,
  )
}

describe("SimilarGroups", () => {
  it("shows the similar groups under a heading, each linking to its detail", async () => {
    respondWith([item("g2", "Páteční florbalisté"), item("g3", "Nedělní hokejbal")])
    renderIt()

    expect(await screen.findByRole("heading", { name: "Podobné skupiny" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Páteční florbalisté/ })).toHaveAttribute(
      "href",
      "/groups/g2",
    )
    expect(screen.getByRole("link", { name: /Nedělní hokejbal/ })).toHaveAttribute(
      "href",
      "/groups/g3",
    )
    expect(api.get).toHaveBeenCalledWith("groups/g1/similar")
  })

  it("shows nothing when there are no similar groups", async () => {
    respondWith([])
    renderIt()

    await vi.waitFor(() => expect(api.get).toHaveBeenCalled())
    expect(screen.queryByRole("heading", { name: "Podobné skupiny" })).not.toBeInTheDocument()
  })

  it("shows nothing when loading fails", async () => {
    vi.mocked(api.get).mockReturnValue({ json: () => Promise.reject(new Error("boom")) } as never)
    renderIt()

    await vi.waitFor(() => expect(api.get).toHaveBeenCalled())
    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
  })
})
