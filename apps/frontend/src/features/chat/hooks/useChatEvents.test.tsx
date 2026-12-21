import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chatKeys } from "@/features/chat/api/chatKeys"
import type { DirectMessagePage } from "@/features/chat/api/chatSchemas"
import { useChatEvents } from "@/features/chat/hooks/useChatEvents"

// The browser's EventSource, by hand: jsdom has none.
class FakeEventSource {
  static last: FakeEventSource | null = null
  readonly listeners = new Map<string, ((event: MessageEvent<string>) => void)[]>()
  isClosed = false
  constructor(
    readonly url: string,
    readonly init?: EventSourceInit,
  ) {
    FakeEventSource.last = this
  }
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }
  close() {
    this.isClosed = true
  }
  emit(type: string, data: unknown = "") {
    const event = { data: JSON.stringify(data) } as MessageEvent<string>
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }
}

const aMessage = (id: string) => ({
  id,
  body: "Ahoj",
  createdAt: "2026-12-20T10:00:00.000Z",
  senderId: "libor",
  replyTo: null,
  reactions: [] as { userId: string; reaction: string }[],
})

const setup = (isEnabled = true) => {
  const client = new QueryClient()
  client.setQueryData(chatKeys.messages("libor"), {
    pageParams: [null],
    pages: [{ friend: { id: "libor", name: "Libor", image: null }, items: [], nextBefore: null }],
  })
  const invalidate = vi.spyOn(client, "invalidateQueries")
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => useChatEvents(isEnabled), { wrapper })
  return { client, invalidate, hook, source: FakeEventSource.last }
}

describe("useChatEvents", () => {
  beforeEach(() => {
    FakeEventSource.last = null
    vi.stubGlobal("EventSource", FakeEventSource)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("listens with the session's cookie", () => {
    const { source } = setup()
    expect(source?.url).toMatch(/\/conversations\/events$/)
    expect(source?.init).toEqual({ withCredentials: true })
  })

  it("does not listen for a visitor", () => {
    const { source } = setup(false)
    expect(source).toBeNull()
  })

  it("puts a new message into the open conversation and refreshes the counts", () => {
    const { client, invalidate, source } = setup()

    act(() => source!.emit("message", { friendId: "libor", message: aMessage("m1") }))

    const data = client.getQueryData<{ pages: DirectMessagePage[] }>(chatKeys.messages("libor"))
    expect(data?.pages[0]?.items.map((item) => item.id)).toEqual(["m1"])
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.unreadCount() })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.conversations() })
  })

  it("shows a changed reaction without touching the counts", () => {
    const { client, invalidate, source } = setup()
    act(() => source!.emit("message", { friendId: "libor", message: aMessage("m1") }))
    invalidate.mockClear()

    const reactions = [{ userId: "libor", reaction: "HEART" }]
    act(() =>
      source!.emit("message-changed", {
        friendId: "libor",
        message: { ...aMessage("m1"), reactions },
      }),
    )

    const data = client.getQueryData<{ pages: DirectMessagePage[] }>(chatKeys.messages("libor"))
    expect(data?.pages[0]?.items.map((item) => item.reactions)).toEqual([reactions])
    expect(invalidate).not.toHaveBeenCalled()
  })

  it("refreshes the counts when another window read a conversation", () => {
    const { invalidate, source } = setup()
    act(() => source!.emit("read", { friendId: "libor" }))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.unreadCount() })
  })

  it("loads everything again after a reconnect, not on the first opening", () => {
    const { invalidate, source } = setup()
    act(() => source!.emit("open"))
    expect(invalidate).not.toHaveBeenCalled()
    act(() => source!.emit("open"))
    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.all() })
  })

  it("closes the stream on sign-out", () => {
    const { hook, source } = setup()
    hook.unmount()
    expect(source?.isClosed).toBe(true)
  })
})
