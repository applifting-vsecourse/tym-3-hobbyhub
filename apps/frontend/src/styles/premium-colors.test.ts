import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// Read from the disk: Vitest empties the stylesheets it imports.
const globalCss = readFileSync("src/styles/global.css", "utf8")

// The gold of HobbyHub Premium has one source of truth (DESIGN.md): its values
// are written once in global.css, and only the shared components in
// components/hobbyhub turn the tokens into classes. A feature composes those.
const sources = import.meta.glob<string>("/src/**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
})
const GOLD_CLASS = /(?:bg|text|border|fill|stroke|ring|outline|decoration)-(?:premium|gold)\b/
const GOLDS = [...globalCss.matchAll(/--gold-(?:bright|bright-ink|deep): (#[0-9a-f]{6});/g)].map(
  (match) => match[1] ?? "",
)

describe("the colours of premium", () => {
  it("are each written once, in global.css", () => {
    expect(GOLDS).toHaveLength(3)
    for (const gold of GOLDS) {
      expect(globalCss.toLowerCase().split(gold)).toHaveLength(2)
      const copies = Object.entries(sources).filter(([, code]) => code.toLowerCase().includes(gold))
      expect(copies.map(([path]) => path)).toEqual([])
    }
  })

  // Six tokens in each theme and the two that turn bright on a photo.
  it("have every premium token of both themes pointing to them", () => {
    const values = [...globalCss.matchAll(/^ {2}--premium[a-z-]*: (.+);$/gm)].map(
      ([, value]) => value,
    )
    expect(values).toHaveLength(14)
    for (const value of values) expect(value).toMatch(/^var\(--gold-/)
  })

  it("are used as classes by the shared components only", () => {
    const strays = Object.entries(sources)
      .filter(([path]) => !path.startsWith("/src/components/hobbyhub/") && !path.includes(".test."))
      .filter(([, code]) => GOLD_CLASS.test(code))
    expect(Object.keys(sources).length).toBeGreaterThan(100)
    expect(strays.map(([path]) => path)).toEqual([])
  })
})
