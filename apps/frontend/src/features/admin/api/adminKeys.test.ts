import { describe, expect, it } from "vitest"

import { adminKeys } from "@/features/admin/api/adminKeys"

// TanStack Query invalidates by prefix: a root refreshes a query only if the
// query's key starts with it.
const startsWith = (key: readonly unknown[], root: readonly unknown[]) =>
  expect(key.slice(0, root.length)).toEqual(root)

describe("adminKeys", () => {
  it("puts every user detail and what hangs on it under userDetails()", () => {
    startsWith(adminKeys.user("u1"), adminKeys.userDetails())
    startsWith(adminKeys.userEvents("u1"), adminKeys.userDetails())
    startsWith(adminKeys.userBlocks("u1"), adminKeys.userDetails())
    startsWith(adminKeys.userReports("u1"), adminKeys.userDetails())
  })

  it("puts every page of the event list under eventLists()", () => {
    startsWith(adminKeys.events("", 0), adminKeys.eventLists())
    startsWith(adminKeys.events("tenis", 20), adminKeys.eventLists())
  })

  it("puts every event detail and its reports under eventDetails()", () => {
    startsWith(adminKeys.event("e1"), adminKeys.eventDetails())
    startsWith(adminKeys.eventReports("e1"), adminKeys.eventDetails())
  })

  it("puts every filter of the report queue under reportLists(), but not the count", () => {
    startsWith(
      adminKeys.reports({ status: "ALL", mine: false, offset: 0 }),
      adminKeys.reportLists(),
    )
    expect(adminKeys.newReportsCount().slice(0, 2)).not.toEqual(adminKeys.reportLists())
  })

  it("keeps the roots apart, so a user detail is not an event detail", () => {
    expect(adminKeys.userDetails()).not.toEqual(adminKeys.eventDetails())
    expect(adminKeys.eventLists()).not.toEqual(adminKeys.eventDetails())
  })
})
