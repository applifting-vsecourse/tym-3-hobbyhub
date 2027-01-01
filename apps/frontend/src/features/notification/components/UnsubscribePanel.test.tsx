import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { apiRefusal } from "@/test/apiError"
import { renderWithRouter } from "@/test/renderWithRouter"

import type { EmailTopic } from "@/features/notification/api/emailSettings"
import { UnsubscribePanel } from "@/features/notification/components/UnsubscribePanel"

const api = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api }))

const renderPanel = (token: string | undefined, topic?: EmailTopic) =>
  renderWithRouter(
    <QueryClientProvider client={new QueryClient()}>
      <UnsubscribePanel
        topic={topic}
        token={token}
      />
    </QueryClientProvider>,
  )

const confirm = () => screen.getByRole("button", { name: "Odhlásit odběr" })

describe("UnsubscribePanel", () => {
  beforeEach(() => {
    api.post.mockReset().mockReturnValue({ json: () => Promise.resolve({ topic: "RATINGS" }) })
  })

  // Mail scanners open links ahead of the reader.
  it("changes nothing until the button is pressed", async () => {
    const user = userEvent.setup()
    await renderPanel("abc.def", "RATINGS")
    expect(
      screen.getByRole("heading", { name: "Nechceš e-maily „Hodnocení“?" }),
    ).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()

    await user.click(confirm())

    expect(api.post).toHaveBeenCalledWith("notifications/unsubscribe", {
      searchParams: { token: "abc.def" },
    })
    expect(await screen.findByText("Odhlášeno")).toBeInTheDocument()
    expect(screen.getByText(/Už ti nepřijdou e-maily „Hodnocení“/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Otevřít Nastavení" })).toHaveAttribute(
      "href",
      "/profile/settings/emails",
    )
  })

  it("asks about these e-mails when the address lost the topic", async () => {
    await renderPanel("abc.def")

    expect(screen.getByRole("heading", { name: "Nechceš tyhle e-maily?" })).toBeInTheDocument()
  })

  it("says that a damaged link changed nothing", async () => {
    const user = userEvent.setup()
    api.post.mockReturnValue({
      json: () => Promise.reject(apiRefusal(["INVALID_UNSUBSCRIBE_LINK"])),
    })
    await renderPanel("abc.xyz")

    await user.click(confirm())

    expect(await screen.findByText(/nic se nezměnilo/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Odhlásit odběr" })).not.toBeInTheDocument()
  })

  it("asks nothing when the address has no token", async () => {
    await renderPanel(undefined)

    expect(screen.getByText("Odkaz nefunguje")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("lets the person try again after another failure", async () => {
    const user = userEvent.setup()
    api.post.mockReturnValueOnce({ json: () => Promise.reject(new Error("offline")) })
    await renderPanel("abc.def")

    await user.click(confirm())
    expect(await screen.findByRole("alert")).toBeInTheDocument()

    await user.click(confirm())
    expect(await screen.findByText("Odhlášeno")).toBeInTheDocument()
  })
})
