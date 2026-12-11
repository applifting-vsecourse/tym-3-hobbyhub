import { describe, expect, it } from "vitest"

import type {
  ActivityComboboxCategory,
  ActivityComboboxOption,
} from "@/components/hobbyhub/ActivityCombobox"
import {
  chosenCountIn,
  groupByCategory,
  isListedByCategory,
  isWholeCategory,
  matchesSearch,
  sortOptions,
  startCategoryOf,
  toggleCategory,
  toggleChosen,
  unknownOptionsOf,
  wholeCategoryOf,
} from "@/components/hobbyhub/ActivityCombobox/activityOptions"

const BALL: ActivityComboboxCategory = { id: "c-ball", name: "Míčové", icon: "ball", order: 2 }
const MIND: ActivityComboboxCategory = { id: "c-mind", name: "Deskové", icon: "mind", order: 1 }

const option = (
  id: string,
  label: string,
  category?: ActivityComboboxCategory,
): ActivityComboboxOption => ({ id, label, icon: id, category })

const SACHY = option("sachy", "Šachy", MIND)
const FLORBAL = option("florbal", "Florbal", BALL)
const CHODZE = option("chodze", "Chůze")
const HOKEJ = option("hokej", "Hokej", BALL)

const categories = groupByCategory([FLORBAL, HOKEJ, SACHY], (category) => category.name)
const [mind, ball] = categories

describe("matchesSearch", () => {
  it("finds a keyword without accents or case", () => {
    expect(matchesSearch("sachy", "SACH", ["Šachy"])).toBe(1)
    expect(matchesSearch("sachy", "flor", ["Šachy"])).toBe(0)
  })

  it("matches nothing without keywords", () => {
    expect(matchesSearch("sachy", "sachy")).toBe(0)
  })
})

describe("sortOptions", () => {
  it("sorts by label in the app's language", () => {
    expect(sortOptions([CHODZE, HOKEJ, FLORBAL], "cs").map(({ id }) => id)).toEqual([
      "florbal",
      "hokej",
      "chodze",
    ])
  })
})

describe("unknownOptionsOf", () => {
  it("lists the chosen ids the options do not know", () => {
    expect(unknownOptionsOf(["florbal", "gone"], [FLORBAL], "Neznámá")).toEqual([
      { id: "gone", label: "Neznámá", icon: "" },
    ])
  })
})

describe("groupByCategory", () => {
  it("groups the options in the order of their categories", () => {
    expect(categories.map(({ id, label }) => ({ id, label }))).toEqual([
      { id: "c-mind", label: "Deskové" },
      { id: "c-ball", label: "Míčové" },
    ])
    expect(ball?.options).toEqual([FLORBAL, HOKEJ])
  })

  it("browses by category only when every option has one", () => {
    expect(isListedByCategory(categories, [FLORBAL, HOKEJ, SACHY])).toBe(true)
    expect(isListedByCategory(categories, [FLORBAL, CHODZE])).toBe(false)
    expect(isListedByCategory([], [CHODZE])).toBe(false)
  })
})

describe("choosing", () => {
  it("toggles one activity", () => {
    expect(toggleChosen(["florbal"], "hokej")).toEqual(["florbal", "hokej"])
    expect(toggleChosen(["florbal", "hokej"], "florbal")).toEqual(["hokej"])
  })

  it("chooses the rest of a category, or none once it is whole", () => {
    expect(toggleCategory(["sachy", "hokej"], ball!)).toEqual(["sachy", "hokej", "florbal"])
    expect(toggleCategory(["sachy", "hokej", "florbal"], ball!)).toEqual(["sachy"])
  })

  it("counts the chosen activities of a category", () => {
    expect(chosenCountIn(ball!, ["hokej", "sachy"])).toBe(1)
    expect(isWholeCategory(ball!, ["hokej"])).toBe(false)
    expect(isWholeCategory(ball!, ["hokej", "florbal"])).toBe(true)
  })
})

describe("wholeCategoryOf", () => {
  it("names a category chosen as a whole and nothing else", () => {
    expect(wholeCategoryOf(categories, [FLORBAL, HOKEJ])).toBe(ball)
    expect(wholeCategoryOf(categories, [FLORBAL, HOKEJ, SACHY])).toBeUndefined()
  })

  it("names no category for a single activity", () => {
    expect(wholeCategoryOf(categories, [SACHY])).toBeUndefined()
  })
})

describe("startCategoryOf", () => {
  it("opens on the category of the first chosen activity that has one", () => {
    expect(startCategoryOf(categories, [CHODZE, HOKEJ])).toBe(ball)
  })

  it("opens on the first category without a choice", () => {
    expect(startCategoryOf(categories, [])).toBe(mind)
    expect(startCategoryOf([], [])).toBeUndefined()
  })
})
