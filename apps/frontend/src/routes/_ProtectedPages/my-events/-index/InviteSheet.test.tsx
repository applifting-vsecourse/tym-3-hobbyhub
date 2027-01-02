import { useRef, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { anEvent, NOW } from "@/features/event/components/my-events/myEventsFixtures"

import { InviteSheet } from "./InviteSheet"

const PRICE = { amount: 2900, currency: "CZK" }
const ENDS_AT = "2030-02-10T12:00:00.000Z"

const promotion = {
  promotedAt: null,
  recipients: { size: "COUNTED", count: 34 },
  violations: [],
  limit: 3,
  remaining: 2,
  periodEndsAt: ENDS_AT,
  paid: { price: PRICE, limit: 3, remaining: 3, violations: ["INCLUDED_PROMOTION_LEFT"] },
}
const toppings = {
  allowance: { limit: 3, used: 0, remaining: 3, renewsAt: ENDS_AT },
  events: [],
  price: PRICE,
}

const subscription = (isPremium: boolean) => ({
  isPremium,
  status: isPremium ? "ACTIVE" : "NONE",
  currentPeriodStart: null,
  currentPeriodEnd: isPremium ? ENDS_AT : null,
  cancelAtPeriodEnd: false,
  cardLast4: null,
  price: { amount: 9900, currency: "CZK" },
  teaserHiddenUntil: null,
  seenIntros: [],
})

const server = (isPremium: boolean | "down") => {
  const asked: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const { pathname } = new URL(request.url)
      asked.push(pathname)
      if (isPremium === "down") return Promise.resolve(new Response("{}", { status: 500 }))
      const body = pathname.endsWith("/promotion")
        ? promotion
        : pathname.endsWith("/subscription")
          ? subscription(isPremium)
          : toppings
      return Promise.resolve(Response.json(body))
    }),
  )
  return asked
}

const renderSheet = async ({ canBoost = true, isPromoted = false, isGroupOnly = false } = {}) => {
  const onOpenChange = vi.fn()
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <InviteSheet
        target={{ event: anEvent({ takenCount: 6, isPromoted }), canBoost, isGroupOnly }}
        userId="u1"
        now={NOW}
        isOpen
        onOpenChange={onOpenChange}
      />
    </QueryClientProvider>,
  )
  return { onOpenChange, sheet: await screen.findByRole("dialog", { name: "Pozvat lidi" }) }
}

/** The page's own button opens it, as on the overview. */
function Page() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => setIsOpen(true)}
      >
        Pozvat
      </button>
      <InviteSheet
        target={{ event: anEvent({ takenCount: 6 }), canBoost: true, isGroupOnly: false }}
        userId="u1"
        now={NOW}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        returnFocusRef={buttonRef}
      />
    </>
  )
}

afterEach(() => vi.unstubAllGlobals())

describe("InviteSheet", () => {
  it("has the free message first and premium for both ways under it", async () => {
    const asked = server(false)
    const { sheet } = await renderSheet()

    expect(
      within(sheet).getByText("Začíná za 11 hodin a do minima chybí 2 lidé."),
    ).toBeInTheDocument()
    const copy = within(sheet).getByRole("button", { name: "Zkopírovat zprávu" })
    const unlock = await within(sheet).findByRole("button", { name: "Odemknout s Premium" })
    expect(copy.compareDocumentPosition(unlock)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(within(sheet).getByText(/aktivitu Florbal/)).toBeInTheDocument()
    expect(within(sheet).getByText(/za 99 Kč měsíčně/)).toBeInTheDocument()
    // The server refuses both without premium; there is nothing to ask for.
    expect(asked.filter((path) => !path.endsWith("/subscription"))).toEqual([])

    await userEvent.click(unlock)

    const offer = await screen.findByRole("dialog", { name: /Zviditelnit akci/ })
    expect(
      await within(offer).findByRole("button", { name: /Předplatit za 99\sKč/ }),
    ).toBeInTheDocument()
  })

  it("lets a member pick one, and come back from its confirmation", async () => {
    server(true)
    const { sheet, onOpenChange } = await renderSheet()

    expect(await within(sheet).findByRole("button", { name: "Topovat" })).toBeInTheDocument()
    expect(
      within(sheet).queryByRole("button", { name: "Odemknout s Premium" }),
    ).not.toBeInTheDocument()
    await userEvent.click(within(sheet).getByRole("button", { name: "Propagovat" }))

    const confirmation = await screen.findByRole("dialog", { name: /Propagace akce/ })
    await userEvent.click(await within(confirmation).findByRole("button", { name: "Zpět" }))

    expect(await screen.findByRole("dialog", { name: "Pozvat lidi" })).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  // A co-organizer, or an event of a group only: the server would refuse both.
  it("is just the message for who may not get the event noticed", async () => {
    const asked = server(true)
    const { sheet } = await renderSheet({ canBoost: false })

    expect(within(sheet).getByRole("button", { name: "Zkopírovat zprávu" })).toBeInTheDocument()
    expect(within(sheet).queryByText(/Oslovte lidi z okolí/)).not.toBeInTheDocument()
    expect(asked).toEqual([])
  })

  it("keeps the message when premium cannot be loaded, and says so", async () => {
    server("down")
    const { sheet } = await renderSheet()

    expect(
      await within(sheet).findByText("Možnosti Premium se nepodařilo načíst.", undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument()
    expect(within(sheet).getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
    expect(within(sheet).getByRole("button", { name: "Zkopírovat zprávu" })).toBeInTheDocument()
  })

  it("says that the link of a group's own event is for its members", async () => {
    server(true)
    const { sheet } = await renderSheet({ canBoost: false, isGroupOnly: true })

    expect(within(sheet).getByText(/jen pro členy skupiny/)).toBeInTheDocument()
    expect(within(sheet).queryByText(/veřejnou stránku/)).not.toBeInTheDocument()
  })

  it.each(["Pozvat lidi", "Zviditelnit akci"])(
    "gives the focus back to the button of the page from %s",
    async (step) => {
      server(false)
      await renderWithRouter(
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <Page />
        </QueryClientProvider>,
      )
      const button = screen.getByRole("button", { name: "Pozvat" })
      await userEvent.click(button)
      const sheet = await screen.findByRole("dialog", { name: "Pozvat lidi" })
      if (step !== "Pozvat lidi") {
        await userEvent.click(
          await within(sheet).findByRole("button", { name: "Odemknout s Premium" }),
        )
        await screen.findByRole("dialog", { name: new RegExp(step) })
      }

      await userEvent.keyboard("{Escape}")

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      await waitFor(() => expect(button).toHaveFocus())
    },
  )

  it("closes from the message", async () => {
    server(false)
    const { onOpenChange } = await renderSheet()

    await userEvent.keyboard("{Escape}")

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
