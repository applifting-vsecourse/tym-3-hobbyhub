import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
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

const group = (number: number) => screen.getByRole("group", { name: `Skupina ${number}` })

const fillGroup = async (
  user: ReturnType<typeof userEvent.setup>,
  number: number,
  { count, gender, age }: { count: number; gender: "Muž" | "Žena"; age: string },
) => {
  const row = group(number)
  const counter = within(row).getByRole("textbox", { name: "Počet lidí" })
  await user.clear(counter)
  await user.type(counter, String(count))
  await user.click(within(row).getByRole("radio", { name: gender }))
  await user.type(within(row).getByLabelText("Věk"), age)
}

describe("ExternalGroupsForm", () => {
  // Review of #358: the number is not sent, so one changed meanwhile stays.
  it("saves the groups without the number of seats and refreshes the event", async () => {
    updateExternalSpots.mockResolvedValue(undefined)
    const onChange = vi.fn().mockResolvedValue(undefined)
    const user = await renderForm({ onChange })

    await user.click(screen.getByRole("button", { name: "Přidat skupinu" }))
    await fillGroup(user, 1, { count: 3, gender: "Muž", age: "25" })
    await user.click(screen.getByRole("button", { name: "Přidat skupinu" }))
    await fillGroup(user, 2, { count: 2, gender: "Žena", age: "30" })
    expect(screen.getByText("Popsáno 5 z 5 míst mimo aplikaci")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    await waitFor(() =>
      expect(updateExternalSpots).toHaveBeenCalledWith("e1", {
        externalGroups: [
          { count: 3, gender: "MALE", age: 25 },
          { count: 2, gender: "FEMALE", age: 30 },
        ],
      }),
    )
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Složení je uložené."))
    expect(onChange).toHaveBeenCalled()
  })

  it("refuses more people than the seats outside the app, and a group without gender or age", async () => {
    const user = await renderForm({ event: anEvent({ externalOccupied: 4 }) })

    await user.click(screen.getByRole("button", { name: "Přidat skupinu" }))
    await fillGroup(user, 1, { count: 4, gender: "Muž", age: "25" })
    await user.click(screen.getByRole("button", { name: "Přidat skupinu" }))
    const second = group(2)
    await user.clear(within(second).getByRole("textbox", { name: "Počet lidí" }))
    await user.type(within(second).getByRole("textbox", { name: "Počet lidí" }), "2")
    await user.type(within(second).getByLabelText("Věk"), "12")
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    expect(
      await screen.findByText("Ve složení je víc lidí (6) než míst mimo aplikaci (4)."),
    ).toBeInTheDocument()
    expect(within(second).getByText("Chybí pohlaví")).toBeInTheDocument()
    expect(within(second).getByText("Věk musí být od 18 do 99 let")).toBeInTheDocument()
    expect(updateExternalSpots).not.toHaveBeenCalled()
  })

  it("starts with the saved groups and saves them without a removed one", async () => {
    updateExternalSpots.mockResolvedValue(undefined)
    const user = await renderForm({
      event: anEvent({
        externalGroups: [
          { gender: "MALE", age: 25, count: 3 },
          { gender: "FEMALE", age: 30, count: 2 },
        ],
      }),
    })

    expect(within(group(1)).getByLabelText("Věk")).toHaveValue("25")
    await user.click(screen.getByRole("button", { name: "Odebrat skupinu 1" }))
    await user.click(screen.getByRole("button", { name: "Uložit složení" }))

    await waitFor(() =>
      expect(updateExternalSpots).toHaveBeenCalledWith("e1", {
        externalGroups: [{ count: 2, gender: "FEMALE", age: 30 }],
      }),
    )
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

    expect(screen.queryByRole("button", { name: "Přidat skupinu" })).not.toBeInTheDocument()
  })
})
