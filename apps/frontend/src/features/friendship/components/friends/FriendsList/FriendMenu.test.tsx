import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, vi } from "vitest"

import { FriendMenu } from "@/features/friendship/components/friends/FriendsList/FriendMenu"

const { removeFriend } = vi.hoisted(() => ({ removeFriend: vi.fn() }))
vi.mock("@/features/friendship/api/friendshipRequests", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  removeFriend,
}))

beforeEach(() => {
  removeFriend.mockReset()
  removeFriend.mockResolvedValue(undefined)
})

const renderMenu = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FriendMenu
        friendId="f1"
        friendName="Libor"
      />
    </QueryClientProvider>,
  )

const dots = () => screen.getByRole("button", { name: "Možnosti přítele: Libor" })

type User = ReturnType<typeof userEvent.setup>

const openQuestion = async (user: User) => {
  await user.click(dots())
  await user.click(await screen.findByRole("menuitem", { name: "Odebrat z přátel" }))
  return screen.findByRole("dialog", { name: "Odebrat z přátel?" })
}

describe("FriendMenu", () => {
  it("asks before removing the friend, then removes them", async () => {
    const user = userEvent.setup()
    renderMenu()

    expect(await openQuestion(user)).toHaveTextContent("Libor se to nedozví")
    expect(removeFriend).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Odebrat z přátel" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(removeFriend).toHaveBeenCalledExactlyOnceWith("f1")
  })

  it.each([
    ["„Ponechat“", (user: User) => user.click(screen.getByRole("button", { name: "Ponechat" }))],
    ["closing the question", (user: User) => user.keyboard("{Escape}")],
  ])("keeps the friend on %s and returns focus to the dots", async (_way, leave) => {
    const user = userEvent.setup()
    renderMenu()

    await openQuestion(user)
    await leave(user)

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(dots()).toHaveFocus())
    expect(removeFriend).not.toHaveBeenCalled()
  })

  it("does nothing when the menu closes without a choice", async () => {
    const user = userEvent.setup()
    renderMenu()

    await user.click(dots())
    await screen.findByRole("menuitem", { name: "Odebrat z přátel" })
    await user.keyboard("{Escape}")

    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    await waitFor(() => expect(dots()).toHaveFocus())
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(removeFriend).not.toHaveBeenCalled()
  })

  it("works from the keyboard", async () => {
    const user = userEvent.setup()
    renderMenu()

    await user.tab()
    expect(dots()).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(await screen.findByRole("menuitem", { name: "Odebrat z přátel" })).toHaveFocus()
    await user.keyboard("{Enter}")

    expect(await screen.findByRole("dialog", { name: "Odebrat z přátel?" })).toBeInTheDocument()
  })

  it("forgets a failed attempt when asked again", async () => {
    removeFriend.mockRejectedValue(new Error("down"))
    const user = userEvent.setup()
    renderMenu()

    await openQuestion(user)
    await user.click(screen.getByRole("button", { name: "Odebrat z přátel" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Přítele se nepodařilo odebrat")
    await user.click(screen.getByRole("button", { name: "Ponechat" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    await openQuestion(user)
    expect(screen.queryByRole("alert")).toBeNull()
  })
})
