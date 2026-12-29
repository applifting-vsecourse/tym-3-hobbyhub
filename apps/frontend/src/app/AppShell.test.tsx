import { screen, within } from "@testing-library/react"

import { AppShell } from "@/app/AppShell"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { useSession } from "@/features/auth/hooks/useSession"
import { useIsPremium } from "@/features/premium/hooks/usePremium"

vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: vi.fn() }))
vi.mock("@/features/premium/hooks/usePremium", () => ({ useIsPremium: vi.fn(() => false) }))
// The real menu, bell and messages need the query client; the shell only places them.
vi.mock("@/features/auth/components/HeaderMenu", () => ({
  HeaderMenu: ({ isPremium }: { isPremium?: boolean }) => (isPremium ? "menu s odznakem" : null),
}))
vi.mock("@/features/notification/components/NotificationBell", () => ({
  NotificationBell: () => <button type="button">zvoneček</button>,
}))
vi.mock("@/features/chat/components/ChatHeaderLink", () => ({
  ChatHeaderLink: () => <a href="/messages">zprávy</a>,
}))

const session = (user: Omit<SessionUser, "language"> | null) =>
  vi.mocked(useSession).mockReturnValue({
    user: user && { ...user, language: null },
    isPending: false,
    error: null,
  })

describe("AppShell", () => {
  it("shows the whole navigation, Přidat, the messages and the bell to a signed-in user", async () => {
    session({ id: "u1", name: "Jana Nováková", email: "jana@example.com", emailVerified: true })
    await renderWithRouter(<AppShell>obsah</AppShell>)

    // Header nav and bottom nav: two landmarks with the same name.
    const navs = screen.getAllByRole("navigation", { name: "Hlavní navigace" })
    expect(navs).toHaveLength(2)
    expect(screen.getAllByRole("link", { name: "Moje akce" })).toHaveLength(2)
    expect(screen.getAllByRole("link", { name: "Přátelé" })).toHaveLength(2)
    expect(screen.getAllByRole("link", { name: "Přidat akci" })).not.toHaveLength(0)
    expect(screen.getByRole("button", { name: "zvoneček" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "zprávy" })).toBeInTheDocument()
    expect(screen.getByRole("main")).toHaveTextContent("obsah")
  })

  it("gives a visitor Akce, Přidat akci and Skupiny, without the bell or the messages", async () => {
    session(null)
    await renderWithRouter(<AppShell>obsah</AppShell>)

    const navs = screen.getAllByRole("navigation", { name: "Hlavní navigace" })
    expect(navs).toHaveLength(2)
    for (const nav of navs) {
      expect(within(nav).getByRole("link", { name: "Akce" })).toHaveAttribute("href", "/events")
      expect(within(nav).getByRole("link", { name: "Skupiny" })).toHaveAttribute("href", "/groups")
      expect(within(nav).queryByRole("link", { name: "Moje akce" })).not.toBeInTheDocument()
      expect(within(nav).queryByRole("link", { name: "Přátelé" })).not.toBeInTheDocument()
    }
    expect(screen.getAllByRole("link", { name: "Přidat akci" })).not.toHaveLength(0)
    expect(screen.queryByRole("button", { name: "zvoneček" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "zprávy" })).not.toBeInTheDocument()
    expect(screen.getByRole("main")).toHaveTextContent("obsah")
  })

  it.each([false, true])(
    "puts the premium badge in the header, on the photo too: %s",
    async (isHeaderOnPhoto) => {
      session({ id: "u1", name: "Jana Nováková", email: "jana@example.com", emailVerified: true })
      vi.mocked(useIsPremium).mockReturnValueOnce(true)
      await renderWithRouter(<AppShell isHeaderOnPhoto={isHeaderOnPhoto}>obsah</AppShell>)

      expect(screen.getByRole("banner")).toHaveTextContent("menu s odznakem")
    },
  )

  it("does not ask for the premium of a visitor", async () => {
    session(null)
    await renderWithRouter(<AppShell>obsah</AppShell>)

    expect(useIsPremium).toHaveBeenLastCalledWith({ isEnabled: false })
  })

  it("lays the header on the photo with the same ways on", async () => {
    session(null)
    await renderWithRouter(
      <AppShell
        isHeaderOnPhoto
        search={<input type="search" />}
      >
        obsah
      </AppShell>,
    )

    const header = screen.getByRole("banner")
    expect(within(header).getByRole("link", { name: "HobbyHub" })).toHaveAttribute("href", "/")
    expect(within(header).getByRole("searchbox")).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Akce" })).toHaveAttribute("href", "/events")
    expect(within(header).getByRole("link", { name: "Přidat akci" })).toHaveAttribute(
      "href",
      "/events/new",
    )
    expect(within(header).queryByRole("button", { name: "zvoneček" })).not.toBeInTheDocument()
  })

  it("tells the whole page the height of the bottom nav while it is there", async () => {
    session(null)
    const height = () => document.documentElement.style.getPropertyValue("--bottom-nav-height")
    const { unmount } = await renderWithRouter(<AppShell>obsah</AppShell>)

    expect(height()).toBe("0px")
    unmount()
    expect(height()).toBe("")
  })
})
