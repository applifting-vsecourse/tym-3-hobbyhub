import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { renderWithRouter } from "@/test/renderWithRouter"

import { CookieConsent } from "@/features/legal/components/CookieConsent"
import { hasCookieConsent } from "@/features/legal/lib/cookieConsent"
import type { OptionalCookie } from "@/features/legal/lib/optionalCookies"

// Any existing key does for the purpose.
const ANALYTICS: OptionalCookie = { id: "analytics", labelKey: "footer.about" }
const MARKETING: OptionalCookie = { id: "marketing", labelKey: "footer.discover" }

const banner = () => screen.queryByRole("region", { name: "Nepovinné cookies" })

describe("CookieConsent", () => {
  beforeEach(() => localStorage.clear())

  it("does not show while the app has no optional cookies", async () => {
    await renderWithRouter(<CookieConsent />)

    expect(banner()).not.toBeInTheDocument()
  })

  it("asks about an optional cookie, which stays off until then", async () => {
    await renderWithRouter(<CookieConsent cookies={[ANALYTICS]} />)

    expect(banner()).toHaveTextContent("O HobbyHubu")
    expect(hasCookieConsent("analytics")).toBe(false)
  })

  it.each([
    ["Souhlasím", true],
    ["Odmítnout", false],
  ])("remembers the answer %s and does not ask again", async (name, isAllowed) => {
    const { unmount } = await renderWithRouter(<CookieConsent cookies={[ANALYTICS]} />)

    await userEvent.click(screen.getByRole("button", { name }))

    expect(banner()).not.toBeInTheDocument()
    expect(hasCookieConsent("analytics")).toBe(isAllowed)
    unmount()
    await renderWithRouter(<CookieConsent cookies={[ANALYTICS]} />)
    expect(banner()).not.toBeInTheDocument()
  })

  it("asks again when a cookie is added later", async () => {
    const { unmount } = await renderWithRouter(<CookieConsent cookies={[ANALYTICS]} />)
    await userEvent.click(screen.getByRole("button", { name: "Souhlasím" }))
    unmount()

    await renderWithRouter(<CookieConsent cookies={[ANALYTICS, MARKETING]} />)

    expect(banner()).toBeInTheDocument()
    expect(hasCookieConsent("marketing")).toBe(false)
  })

  it("takes a broken record for no answer", async () => {
    localStorage.setItem("hobbyhub.cookieConsent", "{nope")

    await renderWithRouter(<CookieConsent cookies={[ANALYTICS]} />)

    expect(banner()).toBeInTheDocument()
    expect(hasCookieConsent("analytics")).toBe(false)
  })
})
