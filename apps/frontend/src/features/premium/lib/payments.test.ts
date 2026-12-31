import { describe, expect, it } from "vitest"

import { paymentFilterSchema, type Payment } from "@/features/premium/api/premiumSchemas"
import { byMonth } from "@/features/premium/lib/payments"

const paidAt = (id: string, decidedAt: Date) => ({ id, decidedAt }) as Payment

describe("byMonth", () => {
  it("puts the payments under their months, in the order they came", () => {
    const months = byMonth(
      [
        paidAt("c", new Date(2027, 0, 2)),
        paidAt("b", new Date(2026, 11, 30)),
        paidAt("a", new Date(2026, 11, 1)),
      ],
      "cs",
    )

    expect(months.map(({ label, payments }) => [label, payments.map(({ id }) => id)])).toEqual([
      ["Leden 2027", ["c"]],
      ["Prosinec 2026", ["b", "a"]],
    ])
  })

  it("keeps the same month of two years apart", () => {
    const months = byMonth(
      [paidAt("b", new Date(2027, 11, 1)), paidAt("a", new Date(2026, 11, 1))],
      "cs",
    )

    expect(months).toHaveLength(2)
  })
})

describe("paymentFilterSchema", () => {
  it("reads the filter from the address", () => {
    expect(paymentFilterSchema.parse({ kind: "topping", year: 2026 })).toEqual({
      kind: "topping",
      year: 2026,
    })
  })

  it("filters nothing by a nonsense", () => {
    const filter = paymentFilterSchema.parse({ kind: "wine", year: "last" })

    expect(filter.kind).toBeUndefined()
    expect(filter.year).toBeUndefined()
  })
})
