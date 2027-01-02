import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { anUpcoming, NOW } from "@/features/event/components/my-events/myEventsFixtures"

import { useUpcomingEvents } from "./useUpcomingEvents"

const waiting = anUpcoming({ id: "waiting" }, { status: "PENDING" })
const going = anUpcoming({ id: "going" }, { status: "APPROVED" })

const setup = (pages: Record<string, () => Response>) => {
  const asked: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const offset = new URL(request.url).searchParams.get("offset") ?? ""
      asked.push(offset)
      return Promise.resolve(pages[offset]?.() ?? new Response("{}", { status: 500 }))
    }),
  )
  const { result } = renderHook(() => useUpcomingEvents("u1", NOW), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        {children}
      </QueryClientProvider>
    ),
  })
  return { asked, result }
}

const aPage = (items: unknown[], nextOffset: number | null) => () =>
  Response.json({ items, total: 2, nextOffset })

afterEach(() => vi.unstubAllGlobals())

describe("useUpcomingEvents", () => {
  it("looks for the next event behind a page of waiting requests", async () => {
    const { asked, result } = setup({
      "0": aPage([waiting], 1),
      "1": aPage([going], null),
    })

    await waitFor(() => expect(result.current.next?.event.id).toBe("going"))

    expect(result.current.list.isLoading).toBe(false)
    expect(result.current.others.map(({ event }) => event.id)).toEqual(["waiting"])
    expect(asked).toEqual(["0", "1"])
  })

  it("loads no more than it needs once it has the next event", async () => {
    const { asked, result } = setup({ "0": aPage([going], 1) })

    await waitFor(() => expect(result.current.next?.event.id).toBe("going"))

    expect(result.current.list.hasMore).toBe(true)
    expect(asked).toEqual(["0"])
  })

  it("stops at a failure and keeps what it has", async () => {
    const { asked, result } = setup({ "0": aPage([waiting], 1) })

    await waitFor(() => expect(result.current.list.error).not.toBeNull(), { timeout: 5000 })

    expect(result.current.list.isLoading).toBe(false)
    expect(result.current.others.map(({ event }) => event.id)).toEqual(["waiting"])
    expect(asked.filter((offset) => offset === "0")).toHaveLength(1)
  })
})
