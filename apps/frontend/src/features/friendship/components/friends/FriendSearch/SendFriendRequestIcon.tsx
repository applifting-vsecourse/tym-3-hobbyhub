import { Loader2, UserPlus } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import { sendFriendRequestErrorKey } from "@/features/friendship/api/friendshipRequests"
import type { FriendSearchItem } from "@/features/friendship/api/friendshipSchemas"
import { useSendFriendRequest } from "@/features/friendship/hooks/useSendFriendRequest"

/**
 * #226: asks for friendship right from the search, without opening the
 * profile. The search reloads after it, so the card shows the new relation.
 */
export function SendFriendRequestIcon({ person }: { person: FriendSearchItem }) {
  const { t } = useTranslation()
  const send = useSendFriendRequest(person.id, () => Promise.resolve())

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="relative size-11 shrink-0 md:size-9"
      aria-label={t("friends.action.sendShortLabel", { name: person.name })}
      title={t("friends.action.send")}
      disabled={send.isPending}
      onClick={() =>
        send.mutate(undefined, {
          onError: (error) => toast.error(t(sendFriendRequestErrorKey(error))),
        })
      }
    >
      {send.isPending ? (
        <Loader2
          aria-hidden
          className="animate-spin"
        />
      ) : (
        <UserPlus aria-hidden />
      )}
    </Button>
  )
}
