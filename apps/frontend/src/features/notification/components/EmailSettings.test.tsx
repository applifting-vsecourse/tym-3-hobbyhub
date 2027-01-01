import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { notificationKeys } from "@/features/notification/api/notificationKeys"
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

  // Only the button waits for the save, the switches do not.
  it("keeps a switch turned while saving as unsaved", async () => {
    let finish: (response: Response) => void = () => undefined
    vi.stubGlobal(
      "fetch",
      vi.fn((request: Request) =>
        request.method === "PUT"
          ? new Promise<Response>((resolve) => (finish = resolve))
          : Promise.resolve(json(200, { disabledTopics: [] })),
      ),
    )
    const { navigateAway } = await renderWithRouter(
      <QueryClientProvider client={new QueryClient()}>
        <EmailSettings email="jana@example.com" />
      </QueryClientProvider>,
    )

    await userEvent.click(await screen.findByRole("switch", { name: "Hodnocení" }))
    await userEvent.click(screen.getByRole("button", { name: "Uložit" }))
    const promoted = screen.getByRole("switch", { name: "Propagované akce" })
    await userEvent.click(promoted)
    act(() => finish(json(200, { disabledTopics: ["RATINGS"] })))
    await waitFor(() => expect(screen.getByRole("button", { name: "Uložit" })).toBeEnabled())

    expect(promoted).not.toBeChecked()
    expect(screen.getByRole("switch", { name: "Hodnocení" })).not.toBeChecked()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    navigateAway()
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  // The whole choice is sent, so an old one would turn back on what was
  // switched off elsewhere.
  it("takes over what was switched off on another device, and keeps an unsaved change", async () => {
    const saved: unknown[] = []
    vi.stubGlobal(
      "fetch",
      vi.fn(async (request: Request) => {
        if (request.method !== "PUT") return json(200, { disabledTopics: ["PROMOTIONS"] })
        const body: unknown = await request.json()
        saved.push(body)
        return json(200, body)
      }),
    )
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    client.setQueryData(notificationKeys.emailSettings(), { disabledTopics: [] })
    await renderWithRouter(
      <QueryClientProvider client={client}>
        <EmailSettings email="jana@example.com" />
      </QueryClientProvider>,
    )
    await userEvent.click(screen.getByRole("switch", { name: "Hodnocení" }))

    await act(() => client.invalidateQueries({ queryKey: notificationKeys.emailSettings() }))

    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Propagované akce" })).not.toBeChecked(),
    )
    expect(screen.getByRole("switch", { name: "Hodnocení" })).not.toBeChecked()
    await userEvent.click(screen.getByRole("button", { name: "Uložit" }))
    expect(await screen.findByRole("status")).toBeInTheDocument()
    expect(saved).toEqual([{ disabledTopics: ["RATINGS", "PROMOTIONS"] }])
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
