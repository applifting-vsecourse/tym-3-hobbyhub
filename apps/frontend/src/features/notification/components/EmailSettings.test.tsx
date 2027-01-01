import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { EmailSettings } from "@/features/notification/components/EmailSettings"

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

/** A server that keeps the choice; `isDown` makes it refuse to save. */
const renderSettings = async (disabledTopics: string[], { isDown = false } = {}) => {
  const saved: unknown[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      if (request.method !== "PUT") return json(200, { disabledTopics })
      if (isDown) return json(500, {})
      const body: unknown = await request.json()
      saved.push(body)
      return json(200, body)
    }),
  )
  const result = await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EmailSettings email="jana@example.com" />
    </QueryClientProvider>,
  )
  return { ...result, saved }
}

afterEach(() => vi.unstubAllGlobals())

describe("EmailSettings", () => {
  it("shows what comes and what was switched off", async () => {
    await renderSettings(["PROMOTIONS"])

    expect(await screen.findAllByRole("switch")).toHaveLength(7)
    expect(screen.getByRole("switch", { name: "Připomínky akcí" })).toBeChecked()
    expect(screen.getByRole("switch", { name: "Propagované akce" })).not.toBeChecked()
    expect(screen.getByText(/jana@example\.com/)).toBeInTheDocument()
    expect(screen.getByText(/Vždycky přijde: změna, zrušení/)).toBeInTheDocument()
  })

  it("saves the whole choice only with Uložit", async () => {
    const { saved } = await renderSettings(["PROMOTIONS"])

    await userEvent.click(await screen.findByRole("switch", { name: "Hodnocení" }))
    await userEvent.click(screen.getByRole("switch", { name: "Propagované akce" }))
    expect(saved).toEqual([])

    await userEvent.click(screen.getByRole("button", { name: "Uložit" }))

    expect(await screen.findByRole("status")).toHaveTextContent("Nastavení je uložené.")
    expect(saved).toEqual([{ disabledTopics: ["RATINGS"] }])
  })

  it("keeps the choice and says so when it cannot be saved", async () => {
    await renderSettings([], { isDown: true })

    const ratings = await screen.findByRole("switch", { name: "Hodnocení" })
    await userEvent.click(ratings)
    await userEvent.click(screen.getByRole("button", { name: "Uložit" }))

    expect(
      await screen.findByText("Nastavení se nepodařilo uložit. Zkuste to prosím znovu."),
    ).toBeInTheDocument()
    expect(ratings).not.toBeChecked()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("offers another try when the switches cannot be loaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(json(500, {}))),
    )
    await renderWithRouter(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <EmailSettings email="jana@example.com" />
      </QueryClientProvider>,
    )

    expect(await screen.findByText("Nastavení e-mailů se nepodařilo načíst.")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeEnabled())
  })
})
