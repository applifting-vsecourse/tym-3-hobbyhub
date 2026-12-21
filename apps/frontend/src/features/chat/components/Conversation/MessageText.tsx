import { Link } from "@tanstack/react-router"

import type { MessagePart } from "@/features/chat/lib/messageParts"

const linkClassName =
  "rounded-sm underline underline-offset-2 outline-none focus-visible:ring-[3px] focus-visible:ring-current"

/**
 * The words of a message. React escapes them; only a link to an event or a
 * group of this app comes to life, and it opens here, not in a new window.
 */
export function MessageText({ parts }: { parts: MessagePart[] }) {
  return parts.map((part, index) => {
    if (part.type === "text") return part.text
    const { kind, id, invite } = part.link
    return kind === "event" ? (
      <Link
        key={index}
        to="/events/$eventId"
        params={{ eventId: id }}
        search={{ invite }}
        className={linkClassName}
      >
        {part.text}
      </Link>
    ) : (
      <Link
        key={index}
        to="/groups/$groupId"
        params={{ groupId: id }}
        search={{ invite }}
        className={linkClassName}
      >
        {part.text}
      </Link>
    )
  })
}
