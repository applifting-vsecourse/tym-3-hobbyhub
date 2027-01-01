import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { NotificationSettingsSection } from "@/features/notification/components/NotificationSettingsSection"

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api }))

const answer = (body: unknown) => ({ json: () => Promise.resolve(body) })

const renderSection = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <NotificationSettingsSection />
    </QueryClientProvider>,
  )

const promotions = () => screen.findByRole("switch", { name: "Pozvánky na propagované akce" })

describe("NotificationSettingsSection", () => {
  beforeEach(() => {
    api.get.mockReset().mockReturnValue(answer([{ type: "EVENT_PROMOTED", isEnabled: true }]))
    api.put.mockReset()
  })

  it("says that switching off stops the bell too, not only the e-mail", async () => {
    renderSection()

    expect(await promotions()).toBeChecked()
    expect(await promotions()).toHaveAccessibleDescription(/e-mailem i v notifikacích/)
  })

  it("saves as soon as it is switched", async () => {
    const user = userEvent.setup()
    api.put.mockReturnValue(answer({ type: "EVENT_PROMOTED", isEnabled: false }))
    renderSection()

    await user.click(await promotions())

    expect(api.put).toHaveBeenCalledWith("notifications/settings/EVENT_PROMOTED", {
      json: { isEnabled: false },
    })
    expect(await promotions()).not.toBeChecked()
  })

  it("flips back and says so when it cannot be saved", async () => {
    const user = userEvent.setup()
    api.put.mockReturnValue({ json: () => Promise.reject(new Error("offline")) })
    renderSection()

    await user.click(await promotions())

    expect(await screen.findByRole("alert")).toHaveTextContent("Změnu se nepodařilo uložit")
    expect(await promotions()).toBeChecked()
  })

  it("leaves out a type this version does not know", async () => {
    api.get.mockReturnValue(
      answer([
        { type: "EVENT_PROMOTED", isEnabled: false },
        { type: "SOMETHING_NEW", isEnabled: true },
      ]),
    )
    renderSection()

    expect(await promotions()).not.toBeChecked()
    expect(screen.getAllByRole("switch")).toHaveLength(1)
  })

  it("offers to try again when it cannot be loaded", async () => {
    const user = userEvent.setup()
    api.get.mockReturnValueOnce({ json: () => Promise.reject(new Error("offline")) })
    renderSection()

    await user.click(await screen.findByRole("button", { name: "Zkusit znovu" }))

    await waitFor(async () => expect(await promotions()).toBeChecked())
  })
})
