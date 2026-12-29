import { describe, expect, it } from "vitest"

import { messageParts, partsBesidePreviews, previewLinksOf } from "@/features/chat/lib/messageParts"

const { origin } = window.location

describe("messageParts", () => {
  it("finds links to an event and a group inside the text", () => {
    expect(messageParts(`Jdeš? ${origin}/events/e1, nebo ${origin}/groups/g1/ ?`)).toEqual([
      { type: "text", text: "Jdeš? " },
      { type: "link", text: `${origin}/events/e1`, link: { kind: "event", id: "e1" } },
      { type: "text", text: ", nebo " },
      { type: "link", text: `${origin}/groups/g1/`, link: { kind: "group", id: "g1" } },
      { type: "text", text: " ?" },
    ])
  })

  it("keeps the invite link of a private event", () => {
    const [part] = messageParts(`${origin}/events/e1?invite=abc-123`)
    expect(part).toMatchObject({ link: { kind: "event", id: "e1", invite: "abc-123" } })
  })

  it.each([
    "https://example.com/events/e1",
    `${origin}.example.com/events/e1`,
    `https://example.com/?u=${origin}/events/e1`,
    `${origin}/events/new`,
    `${origin}/events/e1/edit`,
    `${origin}/events`,
    `${origin}/profile/u1`,
    "http://",
    "ftp://example.com/events/e1",
  ])("leaves %s as plain text", (body) => {
    expect(messageParts(body)).toEqual([{ type: "text", text: body }])
  })
})

describe("previewLinksOf", () => {
  it("previews each page once, three at most", () => {
    const body = ["e1", "e1", "e2", "e3", "e4"].map((id) => `${origin}/events/${id}`).join(" ")
    expect(previewLinksOf(messageParts(body)).map(({ link }) => link.id)).toEqual([
      "e1",
      "e2",
      "e3",
    ])
  })
})

describe("partsBesidePreviews", () => {
  const left = (body: string) => {
    const parts = messageParts(body)
    return partsBesidePreviews(parts, previewLinksOf(parts))
      .map(({ text }) => text)
      .join("")
  }
  const event = `${origin}/events/e1`
  const group = `${origin}/groups/g1`

  it.each([
    ["nothing but a link", ` ${event}\n`, ""],
    ["nothing but links", `${event} ${group}`, ""],
    ["links at the end", `Nejdeš?\n${event} ${group}`, "Nejdeš?"],
    [
      "a link inside a sentence",
      `Koukni na ${event}, je to super`,
      `Koukni na ${event}, je to super`,
    ],
    ["one link inside and one at the end", `Místo ${event} radši ${group}`, `Místo ${event} radši`],
    ["no link", "Ahoj", "Ahoj"],
  ])("leaves the right words of %s", (_, body, expected) => {
    expect(left(body)).toBe(expected)
  })

  it("keeps a link that has no preview any more", () => {
    const body = ["e1", "e2", "e3", "e4"].map((id) => `${origin}/events/${id}`).join(" ")
    expect(left(body)).toBe(body)
  })
})
