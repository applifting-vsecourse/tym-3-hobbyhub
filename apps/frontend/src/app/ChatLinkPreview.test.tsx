import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ChatLinkPreview } from "@/app/ChatLinkPreview"
import { apiRefusal } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { AppLink } from "@/features/chat/lib/messageParts"

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get },
}))
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "me" }, isPending: false, error: null }),
}))

const activity = { id: "a1", name: "Florbal", icon: "florbal" }

const anEvent = (more: object = {}) => ({
  id: "e1",
  title: "Čtvrteční florbal",
  imageUrl: null,
  startAt: "2030-01-17T17:00:00.000Z",
  endAt: "2030-01-17T19:00:00.000Z",
  venueType: "PLACE",
  isAddressPublic: false,
  placeName: null,
  district: "Praha 8",
  city: "Praha",
  level: null,
  latitude: null,
  longitude: null,
  approximateRadiusM: null,
  distanceKm: null,
  activity,
  minParticipants: 6,
  maxParticipants: 10,
  takenCount: 8,
  organizerName: "Jana",
  group: null,
  contributionAmount: null,
  isPromoted: false,
  isTopped: false,
  description: "",
  equipment: null,
  contributionNote: null,
  status: "PUBLISHED",
  approvalMode: "MANUAL",
  allowsSubstitutes: true,
  maxSubstitutes: null,
  substituteCount: 0,
  organizerId: "jana",
  visibility: "PRIVATE",
  cancellationReason: null,
  cancellationNote: null,
  stats: null,
  statsMinParticipants: 3,
  statsAccess: "NOT_OFFERED",
  hiddenReason: null,
  rating: { average: null, count: null },
  location: null,
  ...more,
})

const aGroup = {
  id: "g1",
  name: "Florbal Kobylisy",
  description: "",
  locationName: "Praha 8",
  usualSchedule: null,
  tagline: null,
  visibility: "PUBLIC",
  status: "ACTIVE",
  createdAt: "2026-01-01T00:00:00.000Z",
  activity,
  memberCount: 14,
  isActive: true,
  approvalMode: "OPEN",
  meetingDays: [],
  latitude: null,
  longitude: null,
  nextEvent: null,
}

const renderPreview = (link: AppLink, answer: object | Error) => {
  get.mockReturnValue({
    json: () => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)),
  })
  return renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ChatLinkPreview
        link={link}
        fallback={<span>původní odkaz</span>}
      />
    </QueryClientProvider>,
  )
}

describe("ChatLinkPreview", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows an event with its place and free seats, and keeps the invite link", async () => {
    await renderPreview({ kind: "event", id: "e1", invite: "abc" }, anEvent())
    const link = await screen.findByRole("link", { name: /Čtvrteční florbal/ })
    expect(link).toHaveAttribute("href", "/events/e1?invite=abc")
    expect(link).toHaveTextContent("Florbal · Praha 8")
    expect(link).toHaveTextContent("Poslední 2 místa")
    expect(get).toHaveBeenCalledWith("events/e1", { headers: { "X-Event-Invite": "abc" } })
  })

  it("says that an event was cancelled instead of its free seats", async () => {
    await renderPreview({ kind: "event", id: "e1" }, anEvent({ status: "CANCELLED" }))
    const link = await screen.findByRole("link")
    expect(link).toHaveTextContent("Zrušená")
    expect(link).not.toHaveTextContent("volná")
  })

  it.each([
    ["Probíhá", { startAt: "2020-01-17T17:00:00.000Z" }],
    ["Proběhlá", { startAt: "2020-01-17T17:00:00.000Z", endAt: "2020-01-17T19:00:00.000Z" }],
  ])("says %s instead of the seats nobody can take any more", async (text, times) => {
    await renderPreview({ kind: "event", id: "e1" }, anEvent(times))
    const link = await screen.findByRole("link")
    expect(link).toHaveTextContent(text)
    expect(link).not.toHaveTextContent(/míst/)
  })

  it("shows a group with its members", async () => {
    await renderPreview({ kind: "group", id: "g1" }, aGroup)
    const link = await screen.findByRole("link", { name: /Florbal Kobylisy/ })
    expect(link).toHaveAttribute("href", "/groups/g1")
    expect(link).toHaveTextContent("14 členů")
    expect(screen.queryByText("původní odkaz")).toBeNull()
  })

  it.each([
    ["event", "Náhled akce není k dispozici."],
    ["group", "Náhled skupiny není k dispozici."],
  ] as const)("says only that there is no preview of an %s I may not see", async (kind, text) => {
    await renderPreview({ kind, id: "x" }, apiRefusal(["NOT_FOUND"], { status: 404 }))
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.getByText("původní odkaz")).toBeInTheDocument()
    expect(screen.queryByRole("link")).toBeNull()
  })
})
