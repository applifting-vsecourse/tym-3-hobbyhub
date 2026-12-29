import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { WatchLimitNotice } from "@/features/premium/components/limits/WatchLimitNotice"
import { WatchLimitSheet } from "@/features/premium/components/limits/WatchLimitSheet"

const BASKETBALL = { id: "e2", title: "Páteční basketbal" }
const VOLLEYBALL = { id: "e3", title: "Volejbal" }

const renderUi = (ui: React.ReactNode) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {ui}
    </QueryClientProvider>,
  )

describe("WatchLimitNotice", () => {
  it("replies with what the person watches and lets them swap it", async () => {
    const onSwap = vi.fn()
    await renderUi(
      <WatchLimitNotice
        watched={[BASKETBALL]}
        onSwap={onSwap}
      />,
    )

    expect(screen.getByRole("alert")).toHaveTextContent("Hlídáte už Páteční basketbal")
    await userEvent.click(screen.getByRole("button", { name: "Hlídat radši tuhle" }))
    expect(onSwap).toHaveBeenCalledWith("e2")
  })

  it("opens the offer of premium", async () => {
    await renderUi(
      <WatchLimitNotice
        watched={[BASKETBALL]}
        onSwap={vi.fn()}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Bez omezení (funkce Premium)" }))

    expect(await screen.findByText("Hlídáte tolik plných akcí, kolik chcete.")).toBeInTheDocument()
  })

  // Left over from premium: giving one up would not be enough.
  it("sends someone who watches several to their list", async () => {
    await renderUi(
      <WatchLimitNotice
        watched={[BASKETBALL, VOLLEYBALL]}
        onSwap={vi.fn()}
      />,
    )

    expect(screen.getByRole("alert")).toHaveTextContent("Hlídáte už 2 akce")
    expect(screen.queryByRole("button", { name: "Hlídat radši tuhle" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Zobrazit hlídané akce" })).toHaveAttribute(
      "href",
      "/my-events?tab=interested",
    )
  })
})

describe("WatchLimitSheet", () => {
  it("is closed while nothing was refused", async () => {
    await renderUi(
      <WatchLimitSheet
        watched={null}
        onSwap={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("offers the same two ways as the notice", async () => {
    const onSwap = vi.fn()
    const onClose = vi.fn()
    await renderUi(
      <WatchLimitSheet
        watched={[BASKETBALL]}
        onSwap={onSwap}
        onClose={onClose}
      />,
    )

    expect(screen.getByRole("dialog", { name: "Hlídáte už Páteční basketbal" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Hlídat radši tuhle" }))
    expect(onSwap).toHaveBeenCalledWith("e2")

    await userEvent.click(screen.getByRole("button", { name: /Bez omezení/ }))
    expect(onClose).toHaveBeenCalled()
    expect(await screen.findByText("O 15 minut dřív")).toBeInTheDocument()
  })
})
