import type { ReactNode } from "react"
import type { TFunction } from "i18next"

import { inviteSearchSchema } from "@/lib/eventInvite"

/** A link to a page of this app that a message can show a preview of. */
export type AppLink = {
  kind: "event" | "group"
  id: string
  /** The invite link of a private event, handed on as it came. */
  invite?: string
}

/**
 * The preview of a link, handed in from outside the chat. `fallback` is the
 * link itself, for when there is no preview to stand for it; null while the
 * message still shows the link.
 */
export type RenderLinkPreview = (link: AppLink, fallback: ReactNode) => ReactNode

export type MessagePart =
  { type: "text"; text: string } | { type: "link"; text: string; link: AppLink }

/** A message of nothing but links must not load a page of previews. */
const MAX_PREVIEWS = 3

const URL_PATTERN = /https?:\/\/[^\s<>"]+/gi
// What usually belongs to the sentence, not to the address.
const TRAILING_PUNCTUATION = /[.,!?;:)\]}'…]+$/
const PAGE_PATTERN = /^\/(events|groups)\/([\w-]{1,64})\/?$/

/** Only an address of this very app; `new` is the form, not an event or a group. */
function appLinkOf(address: string): AppLink | null {
  if (!URL.canParse(address)) return null
  const url = new URL(address)
  if (url.origin !== window.location.origin) return null
  const [, section, id] = PAGE_PATTERN.exec(url.pathname) ?? []
  if (!section || !id || id === "new") return null
  const { invite } = inviteSearchSchema.parse({
    invite: url.searchParams.get("invite") ?? undefined,
  })
  return { kind: section === "events" ? "event" : "group", id, ...(invite ? { invite } : {}) }
}

/**
 * ADR-0050: a message cut into plain text and links to the app's events and
 * groups. Any other address stays plain text, so a message never leads out.
 */
export function messageParts(body: string): MessagePart[] {
  const parts: MessagePart[] = []
  let end = 0
  for (const match of body.matchAll(URL_PATTERN)) {
    const address = match[0].replace(TRAILING_PUNCTUATION, "")
    const link = appLinkOf(address)
    if (!link) continue
    if (match.index > end) parts.push({ type: "text", text: body.slice(end, match.index) })
    parts.push({ type: "link", text: address, link })
    end = match.index + address.length
  }
  if (end < body.length) parts.push({ type: "text", text: body.slice(end) })
  return parts
}

type LinkPart = Extract<MessagePart, { type: "link" }>

const pageOf = ({ link }: LinkPart) => `${link.kind}/${link.id}`

/** The links to preview under a message, each page once. */
export function previewLinksOf(parts: readonly MessagePart[]): LinkPart[] {
  const byPage = new Map<string, LinkPart>()
  for (const part of parts) {
    if (part.type === "link" && !byPage.has(pageOf(part))) byPage.set(pageOf(part), part)
  }
  return [...byPage.values()].slice(0, MAX_PREVIEWS)
}

/**
 * What is left to write out when the previews stand for their links: links at
 * the end go, one inside a sentence stays, or it would leave a hole there.
 * Empty for a message of nothing but links.
 */
export function partsBesidePreviews(
  parts: readonly MessagePart[],
  previews: readonly LinkPart[],
): MessagePart[] {
  const previewed = new Set(previews.map(pageOf))
  const left = [...parts]
  for (let last = left.at(-1); last; last = left.at(-1)) {
    const isGone = last.type === "link" ? previewed.has(pageOf(last)) : last.text.trim() === ""
    if (!isGone) break
    left.pop()
  }
  const last = left.at(-1)
  if (last?.type === "text") left[left.length - 1] = { type: "text", text: last.text.trimEnd() }
  return left
}

/** A message on one line (the overview, a quote): a link is named, not written out. */
export function messageSummary(t: TFunction, body: string): string {
  return messageParts(body)
    .map((part) => (part.type === "text" ? part.text : t(`chat.message.link.${part.link.kind}`)))
    .join("")
}
