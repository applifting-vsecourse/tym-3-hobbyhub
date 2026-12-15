import { Link } from "@tanstack/react-router"

import type { LegalInline } from "@/features/legal/lib/legalBlocks"

const linkClass =
  "rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"

/** One run of text with its links. */
export function LegalInlineText({ content }: { content: LegalInline[] }) {
  return content.map((part, index) => {
    if (part.kind === "text") return part.text
    if (part.isExternal) {
      return (
        <a
          key={index}
          href={part.href}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          {part.text}
        </a>
      )
    }
    return (
      <Link
        key={index}
        to={part.href}
        className={linkClass}
      >
        {part.text}
      </Link>
    )
  })
}
