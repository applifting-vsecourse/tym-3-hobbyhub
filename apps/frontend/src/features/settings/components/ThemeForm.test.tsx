import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { ThemeForm } from "@/features/settings/components/ThemeForm"

const theme = vi.hoisted(() => ({ theme: "system", setTheme: vi.fn() }))
vi.mock("@/hooks/useTheme", () => ({ useTheme: () => theme }))

describe("ThemeForm", () => {
  beforeEach(() => theme.setTheme.mockReset())

  it("changes the appearance only after Uložit and says so", async () => {
    await renderWithRouter(<ThemeForm />)
    expect(screen.getByRole("radio", { name: "Podle systému" })).toBeChecked()

    await userEvent.click(screen.getByRole("radio", { name: "Tmavý" }))
    expect(theme.setTheme).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole("button", { name: "Uložit" }))

    await waitFor(() => expect(theme.setTheme).toHaveBeenCalledWith("dark"))
    expect(await screen.findByRole("status")).toHaveTextContent("Nastavení je uložené.")
  })

  it("asks before leaving with a change that was not saved", async () => {
    const { navigateAway } = await renderWithRouter(<ThemeForm />)

    await userEvent.click(screen.getByRole("radio", { name: "Světlý" }))
    navigateAway()

    expect(await screen.findByRole("dialog")).toBeInTheDocument()
  })
})
