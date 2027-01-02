import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { apiErrorBody } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import { BoostEventAction } from "./BoostEventAction"

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

const PRICE = { amount: 2900, currency: "CZK" }
const ENDS_AT = "2030-02-10T12:00:00.000Z"

const aPromotion = ({ paid, ...overrides }: { paid?: object } & Record<string, unknown> = {}) => ({
  promotedAt: null,
  recipients: { size: "COUNTED", count: 34 },
  violations: [],
  limit: 3,
  remaining: 2,
  periodEndsAt: ENDS_AT,
  paid: {
    price: PRICE,
    limit: 3,
    remaining: 3,
    violations: ["INCLUDED_PROMOTION_LEFT"],
    ...paid,
  },
  ...overrides,
})
const toppings = (used: number) => ({
  allowance: { limit: 3, used, remaining: 3 - used, renewsAt: ENDS_AT },
  events: [],
  price: PRICE,
})

const server = ({
  promotion = aPromotion(),
  topping = toppings(2),
}: { promotion?: unknown; topping?: unknown } = {}) => {
  const sent: string[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) => {
      const { pathname } = new URL(request.url)
      sent.push(`${request.method} ${pathname}`)
      const body = pathname.endsWith("/promotion") ? promotion : topping
      return Promise.resolve(body === null ? json(500, {}) : json(200, body))
    }),
  )
  return sent
}

/** Premium that ended with the event open: one refuses, the other has no allowance. */
const serverWithoutPremium = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn((request: Request) =>
      Promise.resolve(
        new URL(request.url).pathname.endsWith("/promotion")
          ? json(403, apiErrorBody(["PREMIUM_REQUIRED"], { status: 403 }))
          : json(200, { ...toppings(0), allowance: null }),
      ),
    ),
  )

const renderAction = ({
  isPromoted = false,
  isTopped = false,
  ...props
}: Partial<Parameters<typeof BoostEventAction>[0]> & {
  isPromoted?: boolean
  isTopped?: boolean
} = {}) =>
  renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BoostEventAction
        event={{
          id: "e1",
          title: "Čtvrteční florbal",
          startAt: new Date(2030, 0, 20, 18, 0),
          isPromoted,
          isTopped,
        }}
        userId="u1"
        activityLabel="Florbal"
        {...props}
      />
    </QueryClientProvider>,
  )

const openChoice = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Zviditelnit akci (funkce Premium)" }))
  const sheet = await screen.findByRole("dialog", { name: "Zviditelnit akci" })
  await waitFor(() => expect(within(sheet).queryByRole("status")).not.toBeInTheDocument())
  return sheet
}
const choice = (name: string) => screen.findByRole("region", { name })

afterEach(() => vi.unstubAllGlobals())

describe("BoostEventAction", () => {
  it("asks for nothing until it is opened", async () => {
    const sent = server()
    await renderAction()

    expect(sent).toEqual([])
  })

  it("says what each of the two does and how many are left", async () => {
    server()
    await renderAction()

    const sheet = await openChoice()

    expect(sheet).toHaveTextContent("Vyberte, jak akce získá víc hráčů")
    const promotion = await choice("Propagovat akci")
    expect(promotion).toHaveTextContent(
      "Pozvánku může dostat až 50 lidí z okolí, e-mailem a do zvonečku. Vybíráme ty, kteří mají mezi oblíbenými aktivitu Florbal.",
    )
    expect(promotion).toHaveTextContent("Do 10. 2. vám zbývají 2 ze 3.")
    const topping = await choice("Topovat akci")
    expect(topping).toHaveTextContent("V seznamech bude akce mezi prvními až do svého začátku.")
    expect(topping).toHaveTextContent("Do 10. 2. vám zbývá 1 ze 3.")
  })

  it.each([
    ["Propagovat akci", "Propagovat", "Propagace akce", "Propagovat akci"],
    ["Topovat akci", "Topovat", "Topování akce", "Topovat akci"],
  ])(
    "goes from %s to its confirmation and back, using nothing",
    async (own, pick, next, submit) => {
      const sent = server()
      await renderAction()
      await openChoice()

      await userEvent.click(within(await choice(own)).getByRole("button", { name: pick }))
      const confirmation = await screen.findByRole("dialog", { name: next })
      expect(await within(confirmation).findByRole("button", { name: submit })).toBeInTheDocument()
      await userEvent.click(within(confirmation).getByRole("button", { name: "Zpět" }))

      expect(await screen.findByRole("dialog", { name: "Zviditelnit akci" })).toBeInTheDocument()
      expect(sent.filter((request) => !request.startsWith("GET"))).toEqual([])
    },
  )

  it("offers one more of each for a price once the month is spent", async () => {
    server({
      promotion: aPromotion({
        violations: ["LIMIT_REACHED"],
        remaining: 0,
        paid: { violations: [] },
      }),
      topping: toppings(3),
    })
    await renderAction()
    await openChoice()

    for (const [name, button] of [
      ["Propagovat akci", /Propagovat za 29\sKč/],
      ["Topovat akci", /Topovat za 29\sKč/],
    ] as const) {
      const own = await choice(name)
      expect(own).toHaveTextContent("Tento měsíc využito 3 ze 3. Další 3 budete mít 10. 2.")
      expect(within(own).getByRole("button", { name: button })).toBeInTheDocument()
    }
  })

  it("says when the next promotions come once the paid ones are spent too", async () => {
    server({
      promotion: aPromotion({
        violations: ["LIMIT_REACHED"],
        remaining: 0,
        paid: { violations: ["PAID_LIMIT_REACHED"] },
      }),
    })
    await renderAction()
    await openChoice()

    const promotion = await choice("Propagovat akci")
    expect(promotion).toHaveTextContent(
      "Využili jste propagace v ceně i 3 za příplatek. Další budete mít 10. února 2030.",
    )
    expect(within(promotion).queryByRole("button")).not.toBeInTheDocument()
  })

  it.each([
    ["EVENT_FULL", "Akce je plná, pozvaní by se neměli kam přihlásit."],
    ["NO_RECIPIENTS", "Teď není koho oslovit"],
  ])("gives the reason %s, and topping stays usable", async (violation, reason) => {
    server({ promotion: aPromotion({ violations: [violation] }) })
    await renderAction()
    await openChoice()

    const promotion = await choice("Propagovat akci")
    expect(promotion).toHaveTextContent(reason)
    expect(within(promotion).queryByRole("button")).not.toBeInTheDocument()
    expect(
      within(await choice("Topovat akci")).getByRole("button", { name: "Topovat" }),
    ).toBeInTheDocument()
  })

  it("shows what came of the ones used already, with nothing left to pick", async () => {
    server({
      promotion: aPromotion({ promotedAt: ENDS_AT, violations: ["ALREADY_PROMOTED"] }),
    })
    await renderAction({ isTopped: true })

    const sheet = await openChoice()

    expect(await choice("Propagováno")).toHaveTextContent("Pozvánku dostalo 34 lidí z okolí.")
    expect(await choice("Topováno")).toHaveTextContent("mezi prvními až do svého začátku")
    expect(sheet).not.toHaveTextContent("Vyberte, jak akce získá víc hráčů")
  })

  // Visibility matrix: a small number is never shown.
  it("never says a number of invited below five", async () => {
    server({
      promotion: aPromotion({
        promotedAt: ENDS_AT,
        violations: ["ALREADY_PROMOTED"],
        recipients: { size: "FEW", count: null },
      }),
    })
    await renderAction()
    await openChoice()

    expect(await choice("Propagováno")).toHaveTextContent("Pozvánku dostalo méně než 5 lidí")
  })

  it("keeps the one that loaded when the other did not", async () => {
    server({ promotion: null })
    await renderAction()
    const sheet = await openChoice()

    expect(await within(sheet).findByText("Propagaci se nepodařilo načíst.")).toBeInTheDocument()
    expect(within(sheet).getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
    expect(
      within(await choice("Topovat akci")).getByRole("button", { name: "Topovat" }),
    ).toBeInTheDocument()
  })

  it("keeps the one that loaded usable while the other is tried again", async () => {
    let answer: (response: Response) => void = () => undefined
    const attempts = { promotion: 0 }
    vi.stubGlobal(
      "fetch",
      vi.fn((request: Request) => {
        if (!new URL(request.url).pathname.endsWith("/promotion")) {
          return Promise.resolve(json(200, toppings(2)))
        }
        attempts.promotion += 1
        if (attempts.promotion === 1) return Promise.resolve(json(500, {}))
        return new Promise<Response>((resolve) => {
          answer = resolve
        })
      }),
    )
    await renderAction()
    const sheet = await openChoice()

    const retry = await within(sheet).findByRole("button", { name: "Zkusit znovu" })
    await userEvent.click(retry)

    await waitFor(() => expect(attempts.promotion).toBe(2))
    expect(retry).toBeDisabled()
    expect(
      within(await choice("Topovat akci")).getByRole("button", { name: "Topovat" }),
    ).toBeEnabled()

    answer(json(200, aPromotion()))

    expect(
      await within(await choice("Propagovat akci")).findByRole("button", { name: "Propagovat" }),
    ).toBeEnabled()
  })

  it("offers premium for nothing once both were used and it ended", async () => {
    serverWithoutPremium()
    await renderAction({ isPromoted: true, isTopped: true })
    const sheet = await openChoice()

    expect(await choice("Propagováno")).toHaveTextContent(
      "Akce už byla propagovaná, podruhé to nejde.",
    )
    expect(await choice("Topováno")).toHaveTextContent("Podruhé to u této akce nejde.")
    expect(within(sheet).queryByRole("link")).not.toBeInTheDocument()
    expect(sheet).not.toHaveTextContent("součástí HobbyHub Premium")
  })

  it("leads to premium for the topping alone once the promotion was used", async () => {
    serverWithoutPremium()
    await renderAction({ isPromoted: true })
    const sheet = await openChoice()

    expect(await choice("Propagováno")).toBeInTheDocument()
    expect(await choice("Topovat akci")).toHaveTextContent("Topování je součástí HobbyHub Premium")
    expect(within(sheet).getByRole("link", { name: "Zobrazit Premium" })).toBeInTheDocument()
  })

  it("says both belong to premium once it ended, with one way to it", async () => {
    serverWithoutPremium()
    await renderAction()
    const sheet = await openChoice()

    expect(await choice("Propagovat akci")).toHaveTextContent(
      "Propagace je součástí HobbyHub Premium",
    )
    expect(await choice("Topovat akci")).toHaveTextContent("Topování je součástí HobbyHub Premium")
    expect(within(sheet).getByRole("link", { name: "Zobrazit Premium" })).toHaveAttribute(
      "href",
      "/premium",
    )
    // Trying again would not help.
    expect(within(sheet).queryByRole("button", { name: "Zkusit znovu" })).not.toBeInTheDocument()
    expect(sheet).not.toHaveTextContent("Vyberte, jak akce získá víc hráčů")
  })

  it.each([
    ["choice", "Zviditelnit akci"],
    ["promotion", "Propagace akce"],
  ] as const)("opens the %s at once after paying for premium", async (initialStep, name) => {
    server()
    await renderAction({ initialStep })

    expect(await screen.findByRole("dialog", { name })).toBeInTheDocument()
  })

  it("gives the focus back to the button once closed", async () => {
    server()
    await renderAction()
    await openChoice()

    await userEvent.keyboard("{Escape}")

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: /^Zviditelnit akci/ })).toHaveFocus()
  })

  describe("right after the event was created", () => {
    it("offers topping once", async () => {
      server()
      const onToppingOfferShown = vi.fn()
      await renderAction({ isToppingOffered: true, onToppingOfferShown })

      expect(await screen.findByRole("dialog", { name: "Topování akce" })).toBeInTheDocument()
      expect(onToppingOfferShown).toHaveBeenCalled()
    })

    it("offers nothing when premium ended meanwhile", async () => {
      server({ topping: { ...toppings(0), allowance: null } })
      const onToppingOfferShown = vi.fn()
      await renderAction({ isToppingOffered: true, onToppingOfferShown })

      await waitFor(() => expect(onToppingOfferShown).toHaveBeenCalled())
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })
  })
})
