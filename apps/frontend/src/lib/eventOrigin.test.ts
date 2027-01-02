import { beforeEach, describe, expect, it } from "vitest"

import { eventOrigin, rememberEventOrigin } from "@/lib/eventOrigin"

const visit = (pathname: string, search: object = {}) => rememberEventOrigin({ pathname, search })

describe("eventOrigin", () => {
  beforeEach(() => visit("/"))

  it.each(["/events", "/my-events", "/my-events/history", "/my-events/saved"])(
    "leads back to %s with its filters",
    (pathname) => {
      visit(pathname, { q: "florbal" })
      visit("/events/e1")

      expect(eventOrigin()).toEqual({ to: pathname, search: { q: "florbal" } })
    },
  )

  it("keeps the list through the pages under the event", () => {
    visit("/my-events")
    visit("/events/e1")
    visit("/events/e1/participants", { tab: "requests" })
    visit("/events/e1")

    expect(eventOrigin().to).toBe("/my-events")
  })

  it("leads to the events when the page was opened straight", () => {
    visit("/events/e1")

    expect(eventOrigin()).toEqual({ to: "/events", search: {} })
  })

  // Or an event of a group would lead to a list left long ago.
  it.each(["/groups/g1", "/notifications", "/events/new"])("forgets the list on %s", (pathname) => {
    visit("/my-events")
    visit(pathname)
    visit("/events/e1")

    expect(eventOrigin().to).toBe("/events")
  })
})
