import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { relativeTime } from "@/lib/relativeTime"

import type { ReceivedFriendRequest } from "@/features/friendship/api/friendshipSchemas"
import { FriendRequestDecision } from "@/features/friendship/components/FriendRequestDecision"

/**
 * One request: the person (a link to their profile) and when they asked, the
 * buttons under it on phones and beside it from `md`. Not one link as a whole,
 * because it holds buttons.
 */
export function FriendRequestCard({ request, now }: { request: ReceivedFriendRequest; now: Date }) {
  const { t, i18n } = useTranslation()
  const { sender } = request
  const when = relativeTime(request.requestedAt, now, i18n.language, t("notifications.justNow"))

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <PremiumAvatar
          isPremium={sender.isPremium ?? false}
          size="sm"
        >
          <PersonAvatar
            name={sender.name}
            photo={sender.image}
          />
        </PremiumAvatar>
        <div className="flex min-w-0 flex-col">
          <Link
            to="/profile/$userId"
            params={{ userId: sender.id }}
            className="w-fit typo-title break-words text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
          >
            {sender.name}
          </Link>
          <span className="typo-small break-words text-muted-foreground">{when}</span>
        </div>
      </div>
      <FriendRequestDecision
        senderId={sender.id}
        senderName={sender.name}
        errorAs="toast"
      />
    </article>
  )
}
