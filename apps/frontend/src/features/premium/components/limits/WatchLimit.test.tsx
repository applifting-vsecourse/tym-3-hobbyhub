import type { ComponentProps } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { WatchLimitSheet } from "@/features/premium/components/limits/WatchLimitSheet"

const BASKETBALL = { id: "e2", title: "Páteční basketbal", startAt: new Date(2030, 0, 4, 18, 30) }
const VOLLEYBALL = { id: "e3", title: "Volejbal", startAt: new Date(2030, 0, 5, 9, 0) }

const renderSheet = async (props: Partial<ComponentProps<typeof WatchLimitSheet>> = {}) => {
  const handlers = { onSwap: vi.fn(), onClose: vi.fn(), onShowWatched: vi.fn() }
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <WatchLimitSheet
        watched={[BASKETBALL]}
        eventId="e1"
        {...handlers}
        {...props}
      />
    </QueryClientProvider>,
  )
  return handlers
}

describe("WatchLimitSheet", () => {
  it("is closed while nothing was refused", async () => {
    await renderSheet({ watched: null })

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("says what the person watches and offers both with premium", async () => {
    await renderSheet()

    expect(screen.getByRole("dialog", { name: "Hlídáte už 1 akci z 1" })).toBeInTheDocument()
    expect(screen.getByText("Páteční basketbal")).toBeInTheDocument()
    expect(screen.getByText("pá 4. 1. v 18:30")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Hlídat obě s Premium" })).toBeInTheDocument()
  })

  it("swaps the watched event for free, and closes", async () => {
    const { onSwap, onClose } = await renderSheet()

    await userEvent.click(screen.getByRole("button", { name: "Hlídat radši tuhle" }))

    expect(onClose).toHaveBeenCalledOnce()
    expect(onSwap).toHaveBeenCalledExactlyOnceWith("e2")
    // Closing drops the refusal; the swap has to come after it.
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      onSwap.mock.invocationCallOrder[0] ?? 0,
    )
  })

  // Left over from premium: giving one up would not be enough.
  it("sends someone who watches several to their list", async () => {
    const { onSwap, onShowWatched } = await renderSheet({ watched: [BASKETBALL, VOLLEYBALL] })

    expect(screen.getByRole("dialog", { name: "Hlídáte už 2 akce" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Hlídat i tuhle s Premium" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Hlídat radši tuhle" })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Zobrazit hlídané akce" }))
    expect(onShowWatched).toHaveBeenCalledOnce()
    expect(onSwap).not.toHaveBeenCalled()
  })
})
