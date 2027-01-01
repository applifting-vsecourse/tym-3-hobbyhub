import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { renderWithRouter } from "@/test/renderWithRouter"

import { SettingsList } from "@/features/settings/components/SettingsList"
import { SettingsNav } from "@/features/settings/components/SettingsNav"

const location = vi.hoisted(() => ({ pathname: "/profile/settings/emails" }))
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useLocation: ({ select }: { select: (value: typeof location) => unknown }) => select(location),
}))

const GROUPS = [
  "Účet a přihlášení",
  "Soukromí",
  "E-maily",
  "Jazyk",
  "Vzhled",
  "Platby",
  "Právní dokumenty",
  "Vaše data",
]

describe("the groups of Nastavení", () => {
  it("are links in order, with the open one marked", async () => {
    await renderWithRouter(<SettingsNav />)

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(GROUPS)
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("E-maily")
  })

  it("say on a phone what is in them", async () => {
    await renderWithRouter(<SettingsList />)

    expect(screen.getAllByRole("link")).toHaveLength(GROUPS.length)
    expect(screen.getByRole("link", { name: /Platby/ })).toHaveTextContent(
      "Karta, historie a potvrzení",
    )
    expect(screen.getByRole("link", { name: /Platby/ })).toHaveAttribute(
      "href",
      "/profile/settings/payments",
    )
  })
})
