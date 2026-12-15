import { parseLegalText } from "@/features/legal/lib/legalBlocks"

const text = (value: string) => ({ kind: "text", text: value })

describe("parseLegalText", () => {
  it("splits the text into its blocks", () => {
    expect(
      parseLegalText(
        "> Návrh\n\n## Nadpis\n\n### Část\n\nOdstavec\nna dva řádky\n\n- jedna\n- dvě\n",
      ),
    ).toEqual([
      { kind: "notice", content: [text("Návrh")] },
      { kind: "section", content: [text("Nadpis")] },
      { kind: "subsection", content: [text("Část")] },
      { kind: "paragraph", content: [text("Odstavec na dva řádky")] },
      { kind: "list", items: [[text("jedna")], [text("dvě")]] },
    ])
  })

  it("reads links into the app and out of it", () => {
    expect(parseLegalText("Viz [zásady](/privacy) a [ČOI](https://www.coi.cz).")).toEqual([
      {
        kind: "paragraph",
        content: [
          text("Viz "),
          { kind: "link", text: "zásady", href: "/privacy", isExternal: false },
          text(" a "),
          { kind: "link", text: "ČOI", href: "https://www.coi.cz", isExternal: true },
          text("."),
        ],
      },
    ])
  })

  it.each([
    "[doplní provozovatel: název]",
    "[x](javascript:alert(1))",
    "[x](//evil.example)",
    "<b>x</b>",
  ])("leaves %s as plain text", (value) => {
    expect(parseLegalText(value)).toEqual([{ kind: "paragraph", content: [text(value)] }])
  })
})
