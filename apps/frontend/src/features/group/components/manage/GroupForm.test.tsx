import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { GroupForm } from "@/features/group/components/manage/GroupForm"
import type { ActivityOption } from "@/features/group/lib/groupFormValues"

// The real one asks a geocoder; here picking an address is one click.
vi.mock("@/components/hobbyhub/fields/AddressSearch", () => ({
  AddressSearch: ({
    onSelect,
    placeholder,
  }: {
    onSelect: (address: {
      city: string
      label: string
      latitude: number
      longitude: number
    }) => void
    placeholder: string
  }) => (
    <button
      type="button"
      onClick={() =>
        onSelect({ city: "Praha 8", label: "Praha 8, Česko", latitude: 50.13, longitude: 14.44 })
      }
    >
      {placeholder}
    </button>
  ),
}))

const ACTIVITIES: ActivityOption[] = [
  { id: "a-volejbal", label: "Volejbal", icon: "volejbal" },
  { id: "a-florbal", label: "Florbal", icon: "florbal" },
]

const renderForm = async (props: Partial<Parameters<typeof GroupForm>[0]> = {}) => {
  const onSubmit = vi.fn()
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await renderWithRouter(
    <QueryClientProvider client={queryClient}>
      <GroupForm
        activities={ACTIVITIES}
        isActivitiesLoading={false}
        isActivitiesError={false}
        onRetryActivities={vi.fn()}
        isSubmitting={false}
        onSubmit={onSubmit}
        {...props}
      />
    </QueryClientProvider>,
  )
  return { onSubmit, user: userEvent.setup() }
}

describe("GroupForm", () => {
  it("tells which required fields are missing", async () => {
    const { onSubmit, user } = await renderForm()

    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    expect(await screen.findByText("Zadejte název skupiny")).toBeInTheDocument()
    expect(screen.getByText("Vyberte aktivitu", { selector: "p" })).toBeInTheDocument()
    expect(screen.getByText("Napište pár vět o skupině")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("sends the group's own tagline, emoji included", async () => {
    const { onSubmit, user } = await renderForm()

    await user.type(screen.getByLabelText("Název skupiny"), "Čtvrteční florbalisté")
    await user.type(screen.getByLabelText("Krátký popisek (nepovinné)"), "🏑 Florbal pro radost")
    await user.click(screen.getByRole("combobox", { name: "Aktivita" }))
    await user.click(await screen.findByRole("option", { name: "Florbal" }))
    await user.click(screen.getByRole("button", { name: "Vyberte adresu místa setkání" }))
    await user.type(screen.getByLabelText("Popis"), "Hrajeme každý čtvrtek.")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ tagline: "🏑 Florbal pro radost" }),
    )
  })

  it("asks for the place of the group, which every group has", async () => {
    const { onSubmit, user } = await renderForm()

    await user.type(screen.getByLabelText("Název skupiny"), "Čtvrteční florbalisté")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    expect(await screen.findByText("Vyberte místo setkání")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("rejects a name shorter than three characters", async () => {
    const { user } = await renderForm()

    await user.type(screen.getByLabelText("Název skupiny"), "  ab  ")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    expect(await screen.findByText("Alespoň 3 znaky")).toBeInTheDocument()
  })

  it("counts an emoji as one character, as the server does", async () => {
    const { user } = await renderForm()

    await user.type(screen.getByLabelText("Název skupiny"), "🏀🏀")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    expect(await screen.findByText("Alespoň 3 znaky")).toBeInTheDocument()
  })

  it("sends trimmed values and leaves out empty optional fields", async () => {
    const { onSubmit, user } = await renderForm()

    await user.type(screen.getByLabelText("Název skupiny"), "  Čtvrteční florbalisté ")
    await user.click(screen.getByRole("combobox", { name: "Aktivita" }))
    await user.click(await screen.findByRole("option", { name: "Florbal" }))
    await user.click(screen.getByRole("button", { name: "Vyberte adresu místa setkání" }))
    await user.type(screen.getByLabelText("Obvyklý termín (nepovinné)"), "   ")
    await user.type(screen.getByLabelText("Popis"), "Hrajeme každý čtvrtek.")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith({
      name: "Čtvrteční florbalisté",
      activityId: "a-florbal",
      description: "Hrajeme každý čtvrtek.",
      locationName: "Praha 8",
      usualSchedule: undefined,
      approvalMode: "APPROVAL",
      meetingDays: undefined,
      latitude: 50.13,
      longitude: 14.44,
    })
  })

  it("sends how the group takes people in and the days it meets on", async () => {
    const { onSubmit, user } = await renderForm()

    await user.type(screen.getByLabelText("Název skupiny"), "Čtvrteční florbalisté")
    await user.click(screen.getByRole("combobox", { name: "Aktivita" }))
    await user.click(await screen.findByRole("option", { name: "Florbal" }))
    await user.click(screen.getByRole("button", { name: "Vyberte adresu místa setkání" }))
    await user.click(screen.getByRole("radio", { name: /Otevřená, bez schvalování/ }))
    await user.click(screen.getByRole("button", { name: "Čt" }))
    await user.type(screen.getByLabelText("Popis"), "Hrajeme každý čtvrtek.")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ approvalMode: "OPEN", meetingDays: [4] }),
    )
  })

  // Back from paying for premium: as typed, and sent as if never left.
  it("gives back the group as it was typed", async () => {
    const { onSubmit, user } = await renderForm({
      restoredDraft: {
        name: "Letenští florbalisté",
        activityId: "a-florbal",
        locationName: "Praha 7",
        latitude: 50.1,
        longitude: 14.42,
        description: "Hrajeme každé úterý.",
        approvalMode: "OPEN",
        meetingDays: [2],
      },
    })

    expect(screen.getByLabelText("Název skupiny")).toHaveValue("Letenští florbalisté")
    await user.click(screen.getByRole("button", { name: "Vytvořit skupinu" }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Letenští florbalisté",
        locationName: "Praha 7",
        approvalMode: "OPEN",
        meetingDays: [2],
      }),
    )
  })

  it.each([["nonsense"], [{ name: 5 }], [null]])(
    "starts empty when the kept group is broken: %j",
    async (restoredDraft) => {
      await renderForm({ restoredDraft })
      expect(screen.getByLabelText("Název skupiny")).toHaveValue("")
    },
  )

  it("hands the typed group to the notice over the form", async () => {
    const onDraft = vi.fn()
    const { user } = await renderForm({
      premiumNotice: ({ getDraft }) => (
        <button
          type="button"
          onClick={() => void onDraft(getDraft())}
        >
          Bez omezení
        </button>
      ),
    })

    await user.type(screen.getByLabelText("Název skupiny"), "Letná")
    await user.click(screen.getByRole("button", { name: "Bez omezení" }))

    expect(onDraft).toHaveBeenCalledWith(expect.objectContaining({ name: "Letná" }))
  })

  it("offers a retry when activities fail to load", async () => {
    const onRetryActivities = vi.fn()
    const { user } = await renderForm({
      activities: [],
      isActivitiesError: true,
      onRetryActivities,
    })

    expect(screen.getByText("Aktivity se nepodařilo načíst.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Zkusit znovu" }))
    expect(onRetryActivities).toHaveBeenCalledTimes(1)
  })
})
