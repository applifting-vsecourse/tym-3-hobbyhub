import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { eventPromotionStateSchema } from "@/features/event-promotion/api/eventPromotionSchemas"
import { PromoteEventAction } from "@/features/event-promotion/components/PromoteEventAction"

const { get, post, toast } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  toast: { success: vi.fn() },
}))
vi.mock("@/lib/api-client", () => ({ api: { get, post } }))
vi.mock("sonner", () => ({ toast }))

const NOW = new Date("2030-01-10T12:00:00Z")

// As the server sends it: `count` is null unless the number may be shown.
const aState = (overrides: object = {}) => ({
  promotedAt: null,
  recipients: { size: "COUNTED", count: 12 },
  violations: [],
  limit: 3,
  remaining: 2,
  periodEndsAt: "2030-02-01T12:00:00.000Z",
  ...overrides,
})
const answers = (state: object) => ({ json: () => Promise.resolve(state) })

const open = async (
  state: object,
  { startAt = new Date("2030-01-20T18:00:00Z"), onPromoted = vi.fn() } = {},
) => {
  get.mockReturnValue(answers(state))
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <PromoteEventAction
        event={{ id: "e1", startAt, isPromoted: false }}
        userId="u1"
        onPromoted={onPromoted}
        now={NOW}
      />
    </QueryClientProvider>,
  )
  await userEvent.click(screen.getByRole("button", { name: "Propagovat akci (funkce Premium)" }))
  await screen.findByRole("dialog")
  return { onPromoted }
}
// In the sheet; the button that opened it is hidden behind it.
const submit = () => screen.queryByRole("button", { name: "Propagovat akci" })

describe("PromoteEventAction (#300)", () => {
  beforeEach(() => vi.clearAllMocks())

  it("says how many people it reaches and what is left, and asks only when opened", async () => {
    await open(aState())

    expect(await screen.findByText("lidí pozveme na vaši akci")).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("Do 1. února 2030 vám zbývají 2 propagace z 3.")).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("events/e1/promotion")
    expect(post).not.toHaveBeenCalled()
    expect(screen.queryByText(/Akce začíná brzy/)).not.toBeInTheDocument()
  })

  it("promotes the event once confirmed and shows whom it reached", async () => {
    const { onPromoted } = await open(aState())
    const promoted = aState({
      promotedAt: NOW.toISOString(),
      remaining: 1,
      violations: ["ALREADY_PROMOTED"],
    })
    post.mockReturnValue(answers(promoted))
    get.mockReturnValue(answers(promoted))

    await screen.findByText("lidí pozveme na vaši akci")
    await userEvent.click(submit()!)

    expect(
      await screen.findByText("Akci jste propagovali 10. ledna 2030. Podruhé to nejde."),
    ).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("lidí dostalo pozvánku na vaši akci")).toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalled()
    expect(onPromoted).toHaveBeenCalled()
    expect(submit()).not.toBeInTheDocument()
  })

  // Visibility matrix: a small number is never shown.
  it("says only that there are fewer than 5", async () => {
    await open(aState({ recipients: { size: "FEW", count: null } }))

    expect(await screen.findByText("Méně než 5")).toBeInTheDocument()
    expect(submit()).toBeInTheDocument()
  })

  it.each([
    ["LIMIT_REACHED", /Další budete mít 1. února 2030/],
    ["NO_RECIPIENTS", /Teď není koho oslovit/],
    ["EVENT_FULL", /Akce je plná/],
  ])("gives the reason %s instead of the button", async (violation, text) => {
    await open(aState({ violations: [violation] }))

    expect(await screen.findByText(text)).toBeInTheDocument()
    // No big number above a reason why not.
    expect(screen.queryByText("12")).not.toBeInTheDocument()
    expect(submit()).not.toBeInTheDocument()
  })

  it("warns that the e-mail may be late on the last day", async () => {
    await open(aState(), { startAt: new Date("2030-01-11T11:00:00Z") })

    expect(await screen.findByText(/Akce začíná brzy/)).toBeInTheDocument()
  })

  it("says when it failed and loads the fresh state", async () => {
    await open(aState())
    await screen.findByText("lidí pozveme na vaši akci")
    post.mockReturnValue({ json: () => Promise.reject(new Error("400")) })
    get.mockReturnValue(answers(aState({ violations: ["EVENT_FULL"] })))

    await userEvent.click(submit()!)

    expect(await screen.findByText(/nepodařilo propagovat/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText(/Akce je plná/)).toBeInTheDocument())
  })

  it("offers another try when the state does not load", async () => {
    get.mockReset()
    await open({ nonsense: true })

    expect(await screen.findByText("Propagaci se nepodařilo načíst.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zkusit znovu" })).toBeInTheDocument()
  })
})

it("reads the state the server sends", () => {
  expect(eventPromotionStateSchema.parse(aState()).periodEndsAt).toEqual(
    new Date("2030-02-01T12:00:00.000Z"),
  )
})
