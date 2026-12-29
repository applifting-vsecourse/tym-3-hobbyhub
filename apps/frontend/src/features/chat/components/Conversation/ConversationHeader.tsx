import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"

import type { ConversationPartner } from "@/features/chat/api/chatSchemas"

type ConversationHeaderProps = {
  friend: ConversationPartner | undefined
  /** The way back to the overview: a button in the panel, a link on a phone. */
  back: ReactNode
  /** Following the link to the profile closes the panel. */
  onLeave?: () => void
}

/** Back, and whom I write to; their name leads to their profile. */
export function ConversationHeader({ friend, back, onLeave }: ConversationHeaderProps) {
  return (
    <div className="flex min-h-14 shrink-0 items-center gap-2 border-b border-border px-2 py-2">
      {back}
      {friend ? (
        <>
          <PersonAvatar
            name={friend.name}
            photo={friend.image}
          />
          <Link
            to="/profile/$userId"
            params={{ userId: friend.id }}
            onClick={onLeave}
            className="min-w-0 truncate rounded-sm typo-title text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {friend.name}
          </Link>
        </>
      ) : null}
    </div>
  )
}
