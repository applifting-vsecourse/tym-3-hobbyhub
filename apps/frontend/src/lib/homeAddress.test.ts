import { describe, expect, it } from "vitest"

import { homeAddressLine, homeAddressOf, pickedAddressOf } from "@/lib/homeAddress"

const street = {
  street: "Sokolovská 12",
  district: null,
  city: "Praha",
  postalCode: "186 00",
  country: "Česko",
  latitude: 50.0942,
  longitude: 14.4421,
}
const partOfTown = { ...street, street: null, postalCode: null, district: "Praha 7" }

describe("homeAddressLine", () => {
  it.each([
    ["an address", street, "Sokolovská 12, 186 00 Praha, Česko"],
    ["a part named after its town", partOfTown, "Praha 7, Česko"],
    ["a part with a name of its own", { ...partOfTown, district: "Letná" }, "Letná, Praha, Česko"],
    ["a town", { ...partOfTown, district: null, city: "Brno" }, "Brno, Česko"],
  ])("writes %s on one line", (_name, address, line) => {
    expect(homeAddressLine(address)).toBe(line)
  })
})

describe("the picked and the saved address", () => {
  it.each([
    ["an address", street],
    ["a part of a town", partOfTown],
  ])("turn into each other without a loss: %s", (_name, address) => {
    expect(homeAddressOf(pickedAddressOf(address))).toEqual(address)
  })
})
