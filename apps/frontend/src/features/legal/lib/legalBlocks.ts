// ADR-0047: the texts of the legal documents come from the database in a
// small part of Markdown. Blocks are separated by an empty line:
//
//   ## Heading      a section
//   ### Heading     a part of a section
//   - item          a list, one item a line
//   > text          a notice
//   anything else   a paragraph
//
// A block is of one kind: a list needs an empty line before it, even right
// under the sentence that introduces it, and a notice has "> " only at its
// start, not on every line. Otherwise the marks show up in the text.
//
// and inside a block `[text](address)` is a link, to a page of the app ("/…") or
// to "https://…". Anything else, HTML included, is shown as plain text.

export type LegalInline =
  { kind: "text"; text: string } | { kind: "link"; text: string; href: string; isExternal: boolean }

export type LegalBlock =
  | { kind: "section" | "subsection" | "notice" | "paragraph"; content: LegalInline[] }
  | { kind: "list"; items: LegalInline[][] }

const LINK = /\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[^\s)/][^\s)]*)\)/g

function parseInline(text: string): LegalInline[] {
  const parts: LegalInline[] = []
  let end = 0
  for (const match of text.matchAll(LINK)) {
    const [whole, label = "", href = ""] = match
    if (match.index > end) parts.push({ kind: "text", text: text.slice(end, match.index) })
    parts.push({ kind: "link", text: label, href, isExternal: !href.startsWith("/") })
    end = match.index + whole.length
  }
  if (end < text.length) parts.push({ kind: "text", text: text.slice(end) })
  return parts
}

const PREFIXES = [
  ["### ", "subsection"],
  ["## ", "section"],
  ["> ", "notice"],
] as const

function parseBlock(block: string): LegalBlock {
  const lines = block.split("\n").map((line) => line.trim())
  if (lines.every((line) => line.startsWith("- "))) {
    return { kind: "list", items: lines.map((line) => parseInline(line.slice(2))) }
  }
  const text = lines.join(" ")
  for (const [prefix, kind] of PREFIXES) {
    if (text.startsWith(prefix)) return { kind, content: parseInline(text.slice(prefix.length)) }
  }
  return { kind: "paragraph", content: parseInline(text) }
}

export const parseLegalText = (text: string): LegalBlock[] =>
  text
    .replaceAll("\r\n", "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(parseBlock)
