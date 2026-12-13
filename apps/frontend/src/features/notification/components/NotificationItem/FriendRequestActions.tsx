import { Check, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useDecideFriendRequest } from "@/hooks/useDecideFriendRequest"
import {
  FRIEND_REQUEST_STALE_MESSAGE,
  friendRequestDecisionErrorKey,
  StaleFriendRequestError,
} from "@/lib/friend-requests"

/**
 * #228: "Přijmout" / "Zamítnout" under a friend request still waiting; once
 * it is decided, wherever, what became of it. A withdrawn one has no
 * notification any more. The call and its answers are shared with the tab
 * „Žádosti“ and the profile (`useDecideFriendRequest`).
 */
export function FriendRequestActions({
  senderId,
  senderName,
  status,
}: {
  senderId: string
  senderName: string
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN"
}) {
  const { t } = useTranslation()
  // In a toast: the row itself may go once the real state loads (withdrawn).
  const decide = useDecideFriendRequest(senderId, {
    onStale: () => toast(t(FRIEND_REQUEST_STALE_MESSAGE)),
  })
  const deciding = decide.isPending ? decide.variables : undefined

  if (status === "ACCEPTED" || status === "REJECTED") {
    return (
      <Badge
        variant={status === "ACCEPTED" ? "success" : "secondary"}
        className="w-fit"
      >
        {status === "ACCEPTED" ? <Check aria-hidden /> : null}
        {t(`notifications.friendRequest.${status}`)}
      </Badge>
    )
  }
  if (status !== "PENDING") return null
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          className="max-md:h-11"
          aria-label={t("friends.requests.acceptLabel", { name: senderName })}
          disabled={decide.isPending}
          onClick={() => decide.mutate("accept")}
        >
          <Check aria-hidden />
          {deciding === "accept" ? t("friends.requests.accepting") : t("friends.requests.accept")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="max-md:h-11"
          aria-label={t("friends.requests.rejectLabel", { name: senderName })}
          disabled={decide.isPending}
          onClick={() => decide.mutate("reject")}
        >
          <X aria-hidden />
          {deciding === "reject" ? t("friends.requests.rejecting") : t("friends.requests.reject")}
        </Button>
      </div>
      {decide.isError && !(decide.error instanceof StaleFriendRequestError) ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t(friendRequestDecisionErrorKey(decide.error))}
        </p>
      ) : null}
    </div>
  )
}
