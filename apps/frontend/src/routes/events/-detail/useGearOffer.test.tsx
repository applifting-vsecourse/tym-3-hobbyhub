import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { useSession } from "@/features/auth/hooks/useSession"
import { premiumKeys } from "@/features/premium/api/premiumKeys"

import { useGearOffer } from "./useGearOffer"

vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: vi.fn() }))

const session = (state: { isSignedIn: boolean; isPending?: boolean; error?: Error }) =>
  vi.mocked(useSession).mockReturnValue({
    user: state.isSignedIn ? { id: "u1" } : null,
    isPending: state.isPending ?? false,
    error: state.error ?? null,
  } as ReturnType<typeof useSession>)

const SUBSCRIPTION = {
  isPremium: false,
  status: "NONE",
  currentPeriodStart: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
}

/** The answer waits for `answer()`, so the time before it can be looked at. */
const server = (status: number, body: unknown) => {
  let answer = (): void => undefined
  const fetchMock = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        answer = () =>
          resolve(
            new Response(JSON.stringify(body), {
              status,
              headers: { "Content-Type": "application/json" },
            }),
          )
      }),
  )
  vi.stubGlobal("fetch", fetchMock)
  return { fetchMock, answer: () => answer() }
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

const setTab = (state: DocumentVisibilityState) =>
  act(() => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state)
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }))
  })

const renderOffer = (icon: string | undefined, queryClient = newClient()) => {
  const seen: (string | null)[] = []
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const view = renderHook(
    () => {
      const offer = useGearOffer(icon)
      seen.push(offer && !offer.isConcealed ? offer.offer.activity : null)
      return offer
    },
    { wrapper },
  )
  return { ...view, seen, queryClient }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("useGearOffer", () => {
  it("shows the ad to a visitor without asking for premium", () => {
    const { fetchMock } = server(401, {})
    session({ isSignedIn: false })

    expect(renderOffer("plavani").result.current?.offer.activity).toBe("plavani")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("waits until it is known who is there", () => {
    server(401, {})
    session({ isSignedIn: false, isPending: true })

    expect(renderOffer("plavani").result.current).toBeNull()
  })

  it("does not take a session that failed to load for a visitor", () => {
    server(500, {})
    session({ isSignedIn: false, error: new Error("Failed to load session") })

    expect(renderOffer("plavani").result.current).toBeNull()
  })

  it("shows the ad to someone signed in only once they surely have no premium", async () => {
    const { fetchMock, answer } = server(200, SUBSCRIPTION)
    session({ isSignedIn: true })
    const { result } = renderOffer("plavani")

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(result.current).toBeNull()
    answer()
    await waitFor(() => expect(result.current?.offer.activity).toBe("plavani"))
  })

  it("never shows it to a member, not even while loading", async () => {
    const { fetchMock, answer } = server(200, { ...SUBSCRIPTION, isPremium: true })
    session({ isSignedIn: true })
    const { seen, queryClient } = renderOffer("plavani")

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    answer()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(new Set(seen)).toEqual(new Set([null]))
  })

  it("shows none when the subscription cannot be told", async () => {
    const { fetchMock, answer } = server(500, {})
    session({ isSignedIn: true })
    const { result, queryClient } = renderOffer("plavani")

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    answer()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(result.current).toBeNull()
  })

  it("takes the ad away when the subscription fails to load again", async () => {
    const first = server(200, SUBSCRIPTION)
    session({ isSignedIn: true })
    const { result, queryClient } = renderOffer("plavani")
    await waitFor(() => expect(first.fetchMock).toHaveBeenCalled())
    first.answer()
    await waitFor(() => expect(result.current?.offer.activity).toBe("plavani"))

    const second = server(500, {})
    void queryClient.invalidateQueries()
    await waitFor(() => expect(second.fetchMock).toHaveBeenCalled())
    second.answer()
    await waitFor(() => expect(result.current).toBeNull())
  })

  it("does not trust an answer from before the page opened", async () => {
    const { fetchMock, answer } = server(200, { ...SUBSCRIPTION, isPremium: true })
    session({ isSignedIn: true })
    const queryClient = newClient()
    queryClient.setQueryData(premiumKeys.subscription(), SUBSCRIPTION)
    const { seen } = renderOffer("plavani", queryClient)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    answer()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(new Set(seen)).toEqual(new Set([null]))
  })

  const renderWithoutPremium = async () => {
    const first = server(200, SUBSCRIPTION)
    session({ isSignedIn: true })
    const view = renderOffer("plavani")
    await waitFor(() => expect(first.fetchMock).toHaveBeenCalled())
    first.answer()
    await waitFor(() => expect(view.result.current?.isConcealed).toBe(false))
    view.seen.length = 0
    return view
  }

  it("is not seen after coming back to the tab with premium bought elsewhere", async () => {
    const { result, seen } = await renderWithoutPremium()

    setTab("hidden")
    const second = server(200, { ...SUBSCRIPTION, isPremium: true })
    setTab("visible")
    await waitFor(() => expect(second.fetchMock).toHaveBeenCalled())
    expect(result.current?.isConcealed).toBe(true)
    second.answer()
    await waitFor(() => expect(result.current).toBeNull())
    expect(new Set(seen)).toEqual(new Set([null]))
  })

  it("keeps its place until coming back is confirmed to change nothing", async () => {
    const { result } = await renderWithoutPremium()

    setTab("hidden")
    const second = server(200, SUBSCRIPTION)
    setTab("visible")
    await waitFor(() => expect(second.fetchMock).toHaveBeenCalled())
    expect(result.current).toMatchObject({ offer: { activity: "plavani" }, isConcealed: true })
    second.answer()
    await waitFor(() => expect(result.current?.isConcealed).toBe(false))
  })

  it("stays in sight during any other refetch", async () => {
    const { seen, queryClient } = await renderWithoutPremium()

    const second = server(200, SUBSCRIPTION)
    void queryClient.invalidateQueries()
    await waitFor(() => expect(second.fetchMock).toHaveBeenCalled())
    second.answer()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(seen).not.toContain(null)
  })

  it("has none for an activity without an offer or a page still loading", () => {
    server(401, {})
    session({ isSignedIn: false })

    expect(renderOffer("sachy").result.current).toBeNull()
    expect(renderOffer(undefined).result.current).toBeNull()
  })
})
