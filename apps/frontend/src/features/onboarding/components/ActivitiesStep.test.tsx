import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ActivitiesStep } from "@/features/onboarding/components/ActivitiesStep"

const ball = { id: "c1", name: "Míčové sporty", icon: "micove-sporty", order: 1 }
const board = { id: "c2", name: "Deskové a karetní hry", icon: "deskove-a-karetni-hry", order: 2 }

const activities = [
  { id: "a1", name: "Florbal", icon: "florbal", category: ball, popularityRank: 2 },
  { id: "a2", name: "Šachy", icon: "sachy", category: board, popularityRank: null },
  { id: "a3", name: "Fotbal", icon: "fotbal", category: ball, popularityRank: 1 },
  { id: "a4", name: "Nohejbal", icon: "nohejbal", category: ball, popularityRank: null },
]

const renderStep = async (onSubmit = vi.fn().mockResolvedValue(undefined), overrides = {}) => {
  await renderWithRouter(
    <ActivitiesStep
      activities={activities}
      activityLabel={(activity) => activity.name}
      isLoadingActivities={false}
      activitiesError={null}
      onReloadActivities={vi.fn()}
      initial={[]}
      isLast={false}
      isReturningToEvent={false}
      isSaving={false}
      hasSaveError={false}
      onSubmit={onSubmit}
      onSkip={vi.fn()}
      onSkipAll={vi.fn()}
      {...overrides}
    />,
  )
  return onSubmit
}

const popular = () => within(screen.getByRole("region", { name: "Nejoblíbenější" }))
const tap = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }))

describe("ActivitiesStep", () => {
  afterEach(() => vi.restoreAllMocks())

  it("asks for at least three and says how many are still missing", async () => {
    const onSkip = vi.fn()
    const onSubmit = await renderStep(undefined, { onSkip })

    expect(
      screen.getByText("Vyber si alespoň 3 aktivity. Podle nich ti najdeme akce."),
    ).toBeInTheDocument()
    await tap("Pokračovat · 0 ze 3")
    expect(await screen.findByRole("alert")).toHaveTextContent("Vyber ještě 3 aktivity.")
    await tap("Fotbal")
    await tap("Florbal")
    await tap("Pokračovat · 2 ze 3")
    expect(await screen.findByRole("alert")).toHaveTextContent("Vyber ještě jednu aktivitu.")
    expect(onSubmit).not.toHaveBeenCalled()
    expect(onSkip).not.toHaveBeenCalled()

    await tap(/^Míčové sporty/)
    await tap("Nohejbal")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    await tap("Pokračovat · 3 vybrané")
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it("lets the person on when the activities could not be loaded", async () => {
    const onSkip = vi.fn()
    await renderStep(undefined, { activities: [], activitiesError: new Error("down"), onSkip })

    await tap("Pokračovat")

    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it("offers the ranked activities first, the most popular in front", async () => {
    await renderStep()

    expect(
      popular()
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Fotbal", "Florbal"])
  })

  it("picks with a tap, takes back with another and says how many are picked", async () => {
    const onSubmit = await renderStep()

    await tap("Fotbal")
    expect(popular().getByRole("button", { name: "Fotbal" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(screen.getByRole("button", { name: "Pokračovat · 1 ze 3" })).toBeInTheDocument()

    await tap("Fotbal")
    expect(screen.getByRole("button", { name: "Pokračovat · 0 ze 3" })).toBeInTheDocument()

    await tap("Florbal")
    await tap(/^Míčové sporty/)
    await tap("Nohejbal")
    await tap("Deskové a karetní hry")
    await tap("Šachy")
    await tap("Pokračovat · 3 vybrané")

    expect(onSubmit).toHaveBeenCalledWith({
      items: ["a1", "a4", "a2"].map((activityId) => ({ activityId, levelId: null })),
    })
  })

  it("opens a category to all its activities and counts the picked ones on it", async () => {
    await renderStep()

    await tap(/^Míčové sporty/)
    await tap("Nohejbal")
    expect(screen.getByRole("button", { name: /Míčové sporty.*1 vybraná/ })).toBeInTheDocument()
  })

  it("finds an activity by typing, without accents, and gives it a tag under the field", async () => {
    await renderStep()

    await userEvent.click(screen.getByRole("combobox", { name: "Hledat aktivitu" }))
    await userEvent.type(screen.getByPlaceholderText("Hledat aktivitu…"), "sach")
    expect(screen.queryByRole("option", { name: /Fotbal/ })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole("option", { name: /Šachy/ }))

    expect(screen.getByRole("button", { name: "Šachy" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("status")).toHaveTextContent("Přidáno: Šachy")
    expect(screen.getByRole("button", { name: "Pokračovat · 1 ze 3" })).toBeInTheDocument()
  })

  it("keeps the tag of a found activity that was taken back", async () => {
    await renderStep()

    await userEvent.click(screen.getByRole("combobox", { name: "Hledat aktivitu" }))
    await userEvent.type(screen.getByPlaceholderText("Hledat aktivitu…"), "sach")
    await userEvent.click(await screen.findByRole("option", { name: /Šachy/ }))
    await tap("Šachy")

    expect(screen.getByRole("button", { name: "Šachy" })).toHaveAttribute("aria-pressed", "false")
  })

  it("does not offer a picked activity in the search again", async () => {
    await renderStep()

    await tap("Fotbal")
    await userEvent.click(screen.getByRole("combobox", { name: "Hledat aktivitu" }))
    await userEvent.type(screen.getByPlaceholderText("Hledat aktivitu…"), "bal")

    expect(await screen.findByRole("option", { name: /Florbal/ })).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: /Fotbal/ })).not.toBeInTheDocument()
  })

  it("shows a tag for an activity saved before that is not among the popular ones", async () => {
    await renderStep(undefined, { initial: [{ activity: activities[1]!, level: null }] })

    expect(screen.getByRole("button", { name: "Šachy" })).toHaveAttribute("aria-pressed", "true")
  })

  it("does not ask for a level, but keeps one saved before", async () => {
    const level = { id: "l3", name: "Pokročilí" }
    const initial = [{ activity: activities[0]!, level }]
    const onSubmit = await renderStep(undefined, { initial })

    expect(screen.queryByText("Pokročilí")).not.toBeInTheDocument()
    // Taken back and picked again, the activity still has its level.
    await tap("Florbal")
    await tap("Florbal")
    await tap("Fotbal")
    await tap(/^Míčové sporty/)
    await tap("Nohejbal")
    await tap("Pokračovat · 3 vybrané")

    expect(onSubmit).toHaveBeenCalledWith({
      items: [
        { activityId: "a1", levelId: "l3" },
        { activityId: "a3", levelId: null },
        { activityId: "a4", levelId: null },
      ],
    })
  })

  it("has no way back on the first step", async () => {
    await renderStep()

    expect(screen.queryByRole("button", { name: "Zpět" })).not.toBeInTheDocument()
  })

  it("goes back to the previous step without saving", async () => {
    const onBack = vi.fn()
    const onSubmit = await renderStep(undefined, { onBack })

    await tap("Zpět")

    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it.each([
    ["a phone", false],
    ["a computer", true],
  ])("has one way to skip everything on %s", async (_name, isDesktop) => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: isDesktop,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    )
    const onSkipAll = vi.fn()
    await renderStep(undefined, { onSkipAll })

    await tap("Přeskočit vše")

    expect(onSkipAll).toHaveBeenCalledTimes(1)
  })

  it("says nothing is available when there are no activities", async () => {
    await renderStep(undefined, { activities: [] })

    expect(screen.getByText("Zatím nejsou k dispozici žádné aktivity.")).toBeInTheDocument()
  })

  it("offers a retry when the activities cannot be loaded", async () => {
    const onReloadActivities = vi.fn()
    await renderStep(undefined, { activitiesError: new Error("boom"), onReloadActivities })

    await tap("Zkusit znovu")
    expect(onReloadActivities).toHaveBeenCalledTimes(1)
  })

  it("shows where you are with a progress bar", async () => {
    await renderStep()

    expect(screen.getByRole("progressbar", { name: "Průběh nastavení profilu" })).toHaveAttribute(
      "aria-valuetext",
      "Krok 1 ze 3",
    )
  })
})
