import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { renderWithRouter } from "@/test/renderWithRouter"

import { LanguageForm } from "@/features/auth/components/LanguageForm"
import { useSession } from "@/features/auth/hooks/useSession"

const requests = vi.hoisted(() => ({ updateLanguage: vi.fn() }))
vi.mock("@/features/auth/api/languageRequests", () => requests)

vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: vi.fn() }))

const renderForm = () =>
  renderWithRouter(
    <QueryClientProvider client={new QueryClient()}>
      <LanguageForm />
    </QueryClientProvider>,
  )

describe("LanguageForm", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("cs")
    requests.updateLanguage.mockReset().mockResolvedValue(undefined)
    vi.mocked(useSession).mockReturnValue({
      user: {
        id: "u1",
        name: "jana",
        email: "jana@example.com",
        emailVerified: true,
        language: "cs",
      },
      isPending: false,
      error: null,
    })
  })

  afterEach(async () => {
    await i18n.changeLanguage("cs")
  })

  it("starts from the account's language", async () => {
    await renderForm()

    expect(screen.getByRole("radio", { name: "Čeština" })).toBeChecked()
  })

  // Nothing changes until "Uložit".
  it("saves the language to the account and switches the app only after Uložit", async () => {
    const user = userEvent.setup()
    await renderForm()

    await user.click(screen.getByRole("radio", { name: "English" }))
    expect(i18n.resolvedLanguage).toBe("cs")

    await user.click(screen.getByRole("button", { name: "Uložit" }))

    await waitFor(() => expect(i18n.resolvedLanguage).toBe("en"))
    expect(requests.updateLanguage).toHaveBeenCalledWith("en")
    expect(await screen.findByRole("status")).toHaveTextContent("Your settings are saved.")
  })

  it("changes nothing and keeps the choice when the language cannot be saved", async () => {
    const user = userEvent.setup()
    requests.updateLanguage.mockRejectedValue(new Error("offline"))
    await renderForm()

    await user.click(screen.getByRole("radio", { name: "English" }))
    await user.click(screen.getByRole("button", { name: "Uložit" }))

    expect(
      await screen.findByText("Nastavení se nepodařilo uložit. Zkuste to prosím znovu."),
    ).toBeInTheDocument()
    expect(i18n.resolvedLanguage).toBe("cs")
    expect(screen.getByRole("radio", { name: "English" })).toBeChecked()
  })

  // The form stays on the page, so the guard has to work after a save too.
  it("asks about the next change as well, after one was saved", async () => {
    const user = userEvent.setup()
    const { navigateAway } = await renderForm()

    await user.click(screen.getByRole("radio", { name: "English" }))
    await user.click(screen.getByRole("button", { name: "Uložit" }))
    expect(await screen.findByRole("status")).toHaveTextContent("Your settings are saved.")

    await user.click(screen.getByRole("radio", { name: "Čeština" }))
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    navigateAway()

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })

  it("asks before leaving with a change that was not saved", async () => {
    const user = userEvent.setup()
    const { navigateAway } = await renderForm()

    await user.click(screen.getByRole("radio", { name: "English" }))
    navigateAway()

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })
})
