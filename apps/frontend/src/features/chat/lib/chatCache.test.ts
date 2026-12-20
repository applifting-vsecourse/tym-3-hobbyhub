import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"

import { chatKeys } from "@/features/chat/api/chatKeys"
import type { DirectMessage } from "@/features/chat/api/chatSchemas"
import { addMessageToCache } from "@/features/chat/lib/chatCache"

const aMessage = (id: string): DirectMessage => ({
  id,
  body: id,
  createdAt: new Date("2026-12-20T10:00:00Z"),
  senderId: "libor",
})

const loaded = (client: QueryClient, ids: string[]) =>
  client.setQueryData(chatKeys.messages("libor"), {
    pageParams: [null],
    pages: [
      {
        friend: { id: "libor", name: "Libor", image: null },
        items: ids.map(aMessage),
        nextBefore: null,
      },
    ],
  })

const idsIn = (client: QueryClient) =>
  client
    .getQueryData<{ pages: { items: DirectMessage[] }[] }>(chatKeys.messages("libor"))
    ?.pages.flatMap((page) => page.items.map((item) => item.id))

describe("addMessageToCache", () => {
  it("puts the message at the newest end", () => {
    const client = new QueryClient()
    loaded(client, ["m1"])
    addMessageToCache(client, "libor", aMessage("m2"))
    expect(idsIn(client)).toEqual(["m2", "m1"])
  })

  it("adds a message only once", () => {
    const client = new QueryClient()
    loaded(client, ["m1"])
    addMessageToCache(client, "libor", aMessage("m1"))
    expect(idsIn(client)).toEqual(["m1"])
  })

  it("leaves a conversation that is not loaded alone", () => {
    const client = new QueryClient()
    addMessageToCache(client, "libor", aMessage("m1"))
    expect(idsIn(client)).toBeUndefined()
  })
})
