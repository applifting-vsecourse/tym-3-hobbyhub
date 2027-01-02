import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

import { OnboardingEnding } from "@/routes/onboarding/-events/OnboardingEnding"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { EventListItem } from "@/features/event/api/eventSchemas"
import type { Onboarding } from "@/features/onboarding/api/onboardingSchemas"

const api = vi.hoisted(() => ({
  onboarding: vi.fn<() => Promise<unknown>>(),
  suggestions: vi.fn<() => Promise<unknown>>(),
  detail: vi.fn<() => Promise<unknown>>(),
  myRequest: vi.fn<() => Promise<unknown>>(),
  ask: vi.fn<() => Promise<unknown>>(),
}))
const answerOf = (path: string) => {
  if (path === "event-suggestions") return api.suggestions()
  if (path.endsWith("/requests/mine")) return api.myRequest()
  return path.startsWith("events/") ? api.detail() : api.onboarding()
}
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: {
    get: (path: string) => ({ json: () => answerOf(path) }),
    post: () => ({ json: api.ask }),
  },
}))
vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: () => ({ user: { id: "me" } }) }))

const home: Onboarding["address"] = {
  street: null,
  district: "Praha 7",
  city: "Praha",
  postalCode: null,
  country: "Česko",
  latitude: 50.1,
  longitude: 14.43,
}
const football = {
  activity: { id: "a1", name: "Fotbal", icon: "fotbal" },
  level: null,
}

const answers = (overrides: Partial<Onboarding> = {}) => ({
  stepsDone: 3,
  skipped: false,
  completedAt: "2027-01-02T10:00:00.000Z",
  interests: [football],
  address: home,
  travelRadiusKm: 25,
  bio: null,
  image: null,
  ...overrides,
})

const event = (overrides: Partial<EventListItem> = {}) => ({
  id: "e1",
  title: "Fotbal 5 na 5",
  imageUrl: null,
  startAt: new Date(Date.now() + 5 * 3600 * 1000).toISOString(),
  endAt: new Date(Date.now() + 7 * 3600 * 1000).toISOString(),
  venueType: "PLACE",
  isAddressPublic: true,
  placeName: "Hala Letná",
  district: "Praha 7",
  city: "Praha",
  level: null,
  latitude: 50.1,
  longitude: 14.42,
  approximateRadiusM: null,
  distanceKm: 2.04,
  activity: {
    id: "a1",
    name: "Fotbal",
    icon: "fotbal",
    defaultMinParticipants: 10,
    defaultMaxParticipants: 22,
  },
  minParticipants: 8,
  maxParticipants: 10,
  takenCount: 8,
  organizerName: "Petr",
  group: null,
  contributionAmount: null,
  isPromoted: false,
  isTopped: false,
  ...overrides,
})

const detail = (overrides: object = {}) => ({
  ...event(),
  distanceKm: null,
  description: "",
  equipment: null,
  contributionNote: null,
  status: "PUBLISHED",
  approvalMode: "MANUAL",
  allowsSubstitutes: false,
  maxSubstitutes: null,
  substituteCount: 0,
  organizerId: "petr",
  visibility: "PUBLIC",
  cancellationReason: null,
  cancellationNote: null,
  stats: null,
  statsAccess: "NOT_OFFERED",
  statsMinParticipants: 3,
  hiddenReason: null,
  rating: { average: null, count: null },
  location: null,
  ...overrides,
})

const request = (status: "PENDING" | "APPROVED") => ({
  id: "r1",
  eventId: "e1",
  status,
  message: null,
  requestedAt: "2027-01-02T10:00:00.000Z",
  decisionMessage: null,
})

const myRequest = (overrides: object = {}) => ({
  request: null,
  violations: [],
  cancelViolations: ["NO_SEAT"],
  leaveViolations: ["NOT_SUBSTITUTE"],
  seat: null,
  attended: null,
  joinsAsSubstitute: false,
  substitutePosition: null,
  applicant: { name: "Ema", image: null, bio: null, hasVerifiedEmail: true },
  ...overrides,
})

const renderEnding = async (
  onboarding: ReturnType<typeof answers>,
  suggestions: { isOwnActivities: boolean; events: ReturnType<typeof event>[] },
) => {
  api.onboarding.mockResolvedValue(onboarding)
  api.suggestions.mockResolvedValue(suggestions)
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OnboardingEnding />
    </QueryClientProvider>,
  )
}

const heading = () => screen.findByRole("heading", { level: 1 })

describe("OnboardingEnding", () => {
  // jsdom has no matchMedia; a desktop renders the sheet as a dialog.
  beforeAll(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })
  beforeEach(() => {
    vi.clearAllMocks()
    api.detail.mockResolvedValue(detail())
    api.myRequest.mockResolvedValue(myRequest())
  })
  afterEach(() => focusManager.setFocused(undefined))

  it("asks for a seat right from the row and then says it waits for the organizer", async () => {
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })

    await userEvent.click(
      await screen.findByRole("button", { name: "Požádat o účast: Fotbal 5 na 5" }),
    )
    api.ask.mockResolvedValue({ ...request("PENDING"), isSubstitute: false })
    api.myRequest.mockResolvedValue(
      myRequest({ request: request("PENDING"), violations: ["ALREADY_REQUESTED"] }),
    )
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Odeslat žádost" }),
    )

    expect(await screen.findByText("Žádost je odeslaná")).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    const row = await screen.findByRole("listitem")
    expect(within(row).getByText("Čeká na schválení")).toBeInTheDocument()
    expect(within(row).queryByRole("button")).not.toBeInTheDocument()
    expect(api.suggestions).toHaveBeenCalledTimes(1)
  })

  it("keeps the page and a half-written request when reading again on return fails", async () => {
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })
    await userEvent.click(
      await screen.findByRole("button", { name: "Požádat o účast: Fotbal 5 na 5" }),
    )
    const message = within(await screen.findByRole("dialog")).getByRole("textbox")
    await userEvent.type(message, "Hraju v bráně")

    api.onboarding.mockRejectedValue(new Error("offline"))
    api.detail.mockRejectedValue(new Error("offline"))
    api.myRequest.mockRejectedValue(new Error("offline"))
    const reads = api.onboarding.mock.calls.length
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
      await Promise.resolve()
    })
    await waitFor(() => expect(api.onboarding.mock.calls.length).toBeGreaterThan(reads))
    // The failure reaches the page one turn later than the call.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))

    expect(screen.queryByText("Akce se teď nepodařilo načíst.")).not.toBeInTheDocument()
    expect(within(screen.getByRole("dialog")).getByRole("textbox")).toHaveValue("Hraju v bráně")
  })

  it("takes the seat at once where the organizer approves nobody", async () => {
    api.detail.mockResolvedValue(detail({ approvalMode: "AUTOMATIC" }))
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })

    expect(
      await screen.findByRole("button", { name: "Obsadit místo: Fotbal 5 na 5" }),
    ).toBeInTheDocument()
  })

  it("leaves the row without the button when the event cannot be read", async () => {
    api.detail.mockRejectedValue(new Error("down"))
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })

    expect(await screen.findByRole("link", { name: /Fotbal 5 na 5/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Požádat|Obsadit/ })).not.toBeInTheDocument()
  })

  it("shows the events with their free seats and the way to every other one", async () => {
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })

    expect(await heading()).toHaveTextContent("Tady je ještě místo")
    expect(screen.getByText("Podle tvých aktivit, do 25 km od tebe.")).toBeInTheDocument()
    const row = screen.getByRole("link", { name: /Fotbal 5 na 5/ })
    expect(row).toHaveAttribute("href", "/events/e1")
    // The words of the event list: free seats, never the minimum.
    expect(row).toHaveTextContent("Poslední 2 místa")
    expect(row).toHaveTextContent("Fotbal · 2 km · Hala Letná, Praha 7")
    expect(screen.getByRole("link", { name: "Zobrazit všechny akce" })).toHaveAttribute(
      "href",
      "/events",
    )
  })

  it("invites to host an event under the others", async () => {
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })

    expect(await screen.findByText(/Nesedí ti termín nebo místo\?/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Přidat akci" })).toHaveAttribute("href", "/events/new")
  })

  it.each([
    [
      "own activities without a place",
      answers({ address: null, travelRadiusKm: null }),
      true,
      "Tady je ještě místo",
      "Podle tvých aktivit, v celé aplikaci.",
    ],
    [
      "a place without activities",
      answers({ interests: [] }),
      false,
      "Tady je ještě místo",
      "Akce do 25 km od tebe.",
    ],
    [
      "nothing filled in",
      answers({ interests: [], address: null, travelRadiusKm: null }),
      false,
      "Tady je ještě místo",
      "Nejbližší termíny v celé aplikaci.",
    ],
    [
      "others in place of the own activities",
      answers(),
      false,
      "Tvoje aktivity tu teď nikdo nepořádá",
      "Do 25 km od tebe je ale místo na těchto akcích.",
    ],
  ])("claims only what it shows: %s", async (_name, onboarding, isOwn, title, description) => {
    await renderEnding(onboarding, { isOwnActivities: isOwn, events: [event()] })

    expect(await heading()).toHaveTextContent(title)
    expect(screen.getByText(description)).toBeInTheDocument()
  })

  it("asks to be the first when there is no event around", async () => {
    await renderEnding(answers(), { isOwnActivities: false, events: [] })

    expect(await heading()).toHaveTextContent("Zatím je tu prázdno")
    expect(
      screen.getByText("Do 25 km od tebe teď není vypsaná žádná akce. Buď první, kdo něco vypíše."),
    ).toBeInTheDocument()
    expect(screen.getAllByRole("link", { name: "Přidat akci" })).toHaveLength(1)
    expect(screen.getByRole("link", { name: "Zobrazit všechny akce" })).toBeInTheDocument()
  })

  it("still leads on when the events cannot be loaded, and tries again", async () => {
    api.suggestions.mockRejectedValueOnce(new Error("down"))
    await renderEnding(answers(), { isOwnActivities: true, events: [event()] })

    expect(await screen.findByText("Akce se teď nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zobrazit všechny akce" })).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Zkusit znovu" }))
    expect(await screen.findByText("Fotbal 5 na 5")).toBeInTheDocument()
  })
})
