import { describe, expect, it } from "vitest"

import { filterSearchParams, NO_FILTERS } from "@/features/event/api/eventsQueryOptions"

// #261: the radius filter is asked of the server by these three parameters.
describe("filterSearchParams", () => {
  it("sends the place and its radius", () => {
    const params = filterSearchParams(
      { ...NO_FILTERS, around: { latitude: 50.1, longitude: 14.45, radiusKm: 25 } },
      20,
      0,
    )
    expect(params.get("aroundLat")).toBe("50.1")
    expect(params.get("aroundLng")).toBe("14.45")
    expect(params.get("radiusKm")).toBe("25")
  })

  // #304: the server knows whose groups from the session.
  it("asks for the events of my groups without sending who I am", () => {
    const params = filterSearchParams({ ...NO_FILTERS, myGroupsOf: "u1" }, 20, 0)
    expect(params.get("onlyMyGroups")).toBe("true")
    expect([...params.values()]).not.toContain("u1")
    expect(filterSearchParams(NO_FILTERS, 20, 0).has("onlyMyGroups")).toBe(false)
  })

  it("sends nothing about a radius without a place", () => {
    const params = filterSearchParams(NO_FILTERS, 20, 0)
    expect(params.has("aroundLat")).toBe(false)
    expect(params.has("radiusKm")).toBe(false)
  })
})
