import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ExternalSpotsRefusedError } from "@/features/participation-request/api/updateExternalSpots"
import { ExternalGroupsForm } from "@/features/participation-request/components/ExternalGroupsForm"
import type { ManagedEventOverview } from "@/features/participation-request/lib/requestDecision"

const { updateExternalSpots, toast } = vi.hoisted(() => ({
  updateExternalSpots: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock("@/features/participation-request/api/updateExternalSpots", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  updateExternalSpots,
}))
vi.mock("sonner", () => ({ toast }))

const anEvent = (overrides: Partial<ManagedEventOverview> = {}): ManagedEventOverview => ({
  id: "e1",
  title: "Čtvrteční florbal",
  when: "Dnes 19:00",
  status: "PUBLISHED",
  startAt: new Date(2030, 0, 1, 19, 0),
  endAt: new Date(2030, 0, 1, 20, 30),
  approvalMode: "MANUAL",
  allowsSubstitutes: false,
  maxSubstitutes: null,
  taken: 9,
  min: 8,
  max: 12,
  approved: 4,
  externalOccupied: 5,
  externalGroups: [],
  fillState: "MINIMUM_REACHED",
  ...overrides,
})

beforeEach(() => {
  updateExternalSpots.mockReset()
  toast.success.mockReset()
})

const renderForm = async (
  props: {
    event?: ManagedEventOverview
    isLocked?: boolean
    onChange?: () => Promise<unknown>
  } = {},
) => {
  await renderWithRouter(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}
    >
      <ExternalGroupsForm
        event={props.event ?? anEvent()}
        isLocked={props.isLocked ?? false}
        onChange={props.onChange}
      />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const setCount = async (
  user: ReturnType<typeof userEvent.setup>,
  label: "Muži" | "Ženy",
  count: number,
) => {
  const counter = screen.getByRole("textbox", { name: label })
  await user.clear(counter)
  await user.type(counter, String(count))
  await user.tab()
}

describe("ExternalGroupsForm", () => {
  // The number is not sent, so one changed meanwhile stays.
  it("saves the men and women with one age, without the number of seats", async () => {
    updateExternalSpots.mockResolvedValue(undefined)
    const onChange = vi.fn().mockResolvedValue(undefined)
    const user = await renderForm({ onChange })

    await setCount(user, "Muži", 3)
    await setCount(user, "Ženy", 2)
    await user.type(screen.getByLabelText("Věk party"), "25")
    expect(screen.getByText("Popsáno 5 z 5 míst mimo aplikaci")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    await waitFor(() =>
      expect(updateExternalSpots).toHaveBeenCalledWith("e1", {
        externalGroups: [
          { count: 3, gender: "MALE", age: 25 },
          { count: 2, gender: "FEMALE", age: 25 },
        ],
      }),
    )
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Složení je uložené."))
    expect(onChange).toHaveBeenCalled()
  })

  it("keeps the two counters within the seats and asks for an adult age", async () => {
    const user = await renderForm({ event: anEvent({ externalOccupied: 4 }) })

    await setCount(user, "Muži", 3)
    await setCount(user, "Ženy", 3)
    expect(screen.getByRole("textbox", { name: "Ženy" })).toHaveValue("1")
    expect(screen.getByRole("button", { name: "Ženy: více" })).toBeDisabled()
    await user.type(screen.getByLabelText("Věk party"), "12")
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    expect(await screen.findByText("Věk musí být od 18 do 99 let")).toBeInTheDocument()
    expect(updateExternalSpots).not.toHaveBeenCalled()
  })

  it("says how many seats stay unspecified", async () => {
    const user = await renderForm()

    await setCount(user, "Muži", 2)

    expect(screen.getByText("3 místa zůstanou neuvedená")).toBeInTheDocument()
  })

  it("starts with the saved groups, other ages as their average", async () => {
    updateExternalSpots.mockResolvedValue(undefined)
    const user = await renderForm({
      event: anEvent({
        externalGroups: [
          { gender: "MALE", age: 25, count: 3 },
          { gender: "FEMALE", age: 30, count: 2 },
        ],
      }),
    })

    expect(screen.getByRole("textbox", { name: "Muži" })).toHaveValue("3")
    expect(screen.getByRole("textbox", { name: "Ženy" })).toHaveValue("2")
    expect(screen.getByLabelText("Věk party")).toHaveValue("27")
    await setCount(user, "Muži", 0)
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    await waitFor(() =>
      expect(updateExternalSpots).toHaveBeenCalledWith("e1", {
        externalGroups: [{ count: 2, gender: "FEMALE", age: 27 }],
      }),
    )
  })

  it("does not save more people than seats, when the seats went down meanwhile", async () => {
    const user = await renderForm({
      event: anEvent({
        externalOccupied: 4,
        externalGroups: [
          { gender: "MALE", age: 25, count: 3 },
          { gender: "FEMALE", age: 25, count: 3 },
        ],
      }),
    })

    expect(
      screen.getByText("Ve složení je víc lidí (6) než míst mimo aplikaci (4)."),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    expect(updateExternalSpots).not.toHaveBeenCalled()
  })

  it("says why the server refused the groups", async () => {
    updateExternalSpots.mockRejectedValue(
      new ExternalSpotsRefusedError(["EXTERNAL_GROUPS_ABOVE_OCCUPIED"]),
    )
    const user = await renderForm({
      event: anEvent({ externalGroups: [{ gender: "MALE", age: 25, count: 3 }] }),
    })

    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    expect(
      await screen.findByText(
        "Ve složení je víc lidí, než je teď míst mimo aplikaci. Počet se mezitím mohl změnit, zkontroluj ho.",
      ),
    ).toBeInTheDocument()
  })

  it("only lists the groups once the event has started", async () => {
    await renderForm({
      isLocked: true,
      event: anEvent({ externalGroups: [{ gender: "FEMALE", age: 30, count: 2 }] }),
    })

    expect(screen.getByText("2× žena, 30 let")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("shows nothing for an event without anyone outside the app", async () => {
    await renderForm({ event: anEvent({ externalOccupied: 0 }) })

    expect(screen.queryByRole("textbox", { name: "Muži" })).not.toBeInTheDocument()
  })
})
