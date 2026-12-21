import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { errorText } from "@/lib/apiError"

import { reactToMessage } from "@/features/chat/api/chatRequests"
import { replaceMessageInCache } from "@/features/chat/lib/chatCache"
import type { MessageReaction } from "@/features/chat/lib/messageReactions"

/** Sets or takes away my reaction; it shows on the message once the server has it. */
export function useReactToMessage(friendId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (choice: { messageId: string; reaction: MessageReaction | null }) =>
      reactToMessage({ friendId, ...choice }),
    onSuccess: (message) => replaceMessageInCache(queryClient, friendId, message),
    onError: (error) => toast.error(errorText(t, error, "chat.reactionRefused")),
  })
}
