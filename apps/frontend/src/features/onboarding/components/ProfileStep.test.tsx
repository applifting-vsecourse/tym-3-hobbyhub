import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ProfileStep } from "@/features/onboarding/components/ProfileStep"

const renderStep = async (
  onSubmit = vi.fn().mockResolvedValue(undefined),
  initial: { bio?: string; image?: string } = {},
) => {
  await renderWithRouter(
    <ProfileStep
      initial={{ bio: null, image: null, ...initial }}
      suggestedAvatar="joginka"
      isLast={true}
      isReturningToEvent={false}
      isSaving={false}
      hasSaveError={false}
      onSubmit={onSubmit}
      onSkipAll={vi.fn()}
    />,
  )
  return onSubmit
}

describe("ProfileStep", () => {
  beforeAll(() => {
    // jsdom has no matchMedia; the picture sheet needs one to pick dialog or drawer.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })

  it("counts the characters of the bio", async () => {
    await renderStep()

    expect(screen.getByText("0 / 300 znaků")).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText("Něco o tobě (nepovinné)"), "Hraju rok")
    expect(screen.getByText("9 / 300 znaků")).toBeInTheDocument()
  })

  it("refuses a bio over 300 characters", async () => {
    const onSubmit = await renderStep()

    await userEvent.click(screen.getByLabelText("Něco o tobě (nepovinné)"))
    await userEvent.paste("a".repeat(301))
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))

    expect(await screen.findByText("Bio může mít nejvýše 300 znaků.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("starts with the suggested avatar and saves it even when nothing is touched", async () => {
    const onSubmit = await renderStep()

    expect(screen.getByRole("button", { name: "Jogínka" })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))

    expect(onSubmit).toHaveBeenCalledWith({ bio: undefined, image: "avatar:joginka" })
  })

  it("keeps a picture saved before instead of suggesting another one", async () => {
    const onSubmit = await renderStep(undefined, { image: "avatar:bezec" })

    expect(screen.getByRole("button", { name: "Běžec" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Jogínka" })).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))

    expect(onSubmit).toHaveBeenCalledWith({ bio: undefined, image: undefined })
  })

  it("finishes with the bio that was written", async () => {
    const onSubmit = await renderStep()

    await userEvent.type(screen.getByLabelText("Něco o tobě (nepovinné)"), "Hraju rok")
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))

    expect(onSubmit).toHaveBeenCalledWith({ bio: "Hraju rok", image: "avatar:joginka" })
  })

  it("saves an emptied bio that was saved before", async () => {
    const onSubmit = await renderStep(undefined, { bio: "Hraju rok" })

    await userEvent.clear(screen.getByLabelText("Něco o tobě (nepovinné)"))
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ bio: undefined }))
  })

  it("asks before the page is left with a bio that was not saved", async () => {
    const { navigateAway } = await renderWithRouter(
      <ProfileStep
        initial={{ bio: null, image: null }}
        suggestedAvatar="joginka"
        isLast={true}
        isReturningToEvent={false}
        isSaving={false}
        hasSaveError={false}
        onSubmit={vi.fn().mockResolvedValue(undefined)}
        onSkipAll={vi.fn()}
      />,
    )

    await userEvent.type(screen.getByLabelText("Něco o tobě (nepovinné)"), "Hraju rok")
    void navigateAway()

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("keeps guarding the bio when the save fails", async () => {
    const { navigateAway } = await renderWithRouter(
      <ProfileStep
        initial={{ bio: null, image: null }}
        suggestedAvatar="joginka"
        isLast={true}
        isReturningToEvent={false}
        isSaving={false}
        hasSaveError={false}
        onSubmit={vi.fn().mockRejectedValue(new Error("down"))}
        onSkipAll={vi.fn()}
      />,
    )

    await userEvent.type(screen.getByLabelText("Něco o tobě (nepovinné)"), "Hraju rok")
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))
    void navigateAway()

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("saves another avatar that was tapped; a second tap does not empty the place", async () => {
    const onSubmit = await renderStep()

    await userEvent.click(screen.getByRole("button", { name: "Florbalista" }))
    await userEvent.click(screen.getByRole("button", { name: "Florbalista" }))
    expect(screen.getByRole("button", { name: "Jogínka" })).toHaveAttribute("aria-pressed", "false")
    await userEvent.click(screen.getByRole("button", { name: "Dokončit" }))

    expect(onSubmit).toHaveBeenCalledWith({ bio: undefined, image: "avatar:florbalista" })
  })

  it("says why a file cannot be the photo", async () => {
    await renderStep()

    await userEvent.upload(
      screen.getByLabelText("Nahrát vlastní fotku", { selector: "input" }),
      new File(["x"], "foto.gif", { type: "image/gif" }),
      { applyAccept: false },
    )

    expect(await screen.findByRole("alert")).toHaveTextContent("Fotka musí být JPG nebo PNG.")
  })
})
