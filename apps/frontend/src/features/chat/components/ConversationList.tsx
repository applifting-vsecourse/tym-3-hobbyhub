import { useInfiniteQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Loader } from "@/components/hobbyhub/Loader"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import { conversationsQueryOptions } from "@/features/chat/api/chatQueryOptions"
import { ConversationRow } from "@/features/chat/components/ConversationList/ConversationRow"

type ConversationListProps = {
  /** The panel opens a conversation in place; without it each row is a link. */
  onOpen?: (friendId: string) => void
  /** Following the link to the friends list closes the panel. */
  onLeave?: () => void
}

/**
 * Zprávy: the conversations with friends, the latest message first. The same
 * list in the panel on a computer and on the page on a phone.
 */
export function ConversationList({ onOpen, onLeave }: ConversationListProps) {
  const { t } = useTranslation()
  const query = useInfiniteQuery(conversationsQueryOptions())
  const conversations = query.data?.pages.flatMap((page) => page.items)

  if (query.isPending) {
    return (
      <div className="flex justify-center py-4">
        <Loader
          variant="ball"
          label={t("chat.overview.loading")}
        />
      </div>
    )
  }
  if (query.isError && !conversations) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-3">
          <span>{t("chat.overview.error")}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-md:h-11"
            onClick={() => void query.refetch()}
          >
            <RefreshCw className="size-4" />
            {t("chat.retry")}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  if (!conversations || conversations.length === 0) {
    return (
      <div className="flex flex-col gap-2 px-3 py-2">
        <p className="typo-body text-muted-foreground">{t("chat.overview.empty")}</p>
        <Button
          asChild
          variant="link"
          className="w-fit px-0"
        >
          <Link
            to={ROUTES.friends}
            onClick={onLeave}
          >
            {t("chat.overview.toFriends")}
          </Link>
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <ul
        aria-label={t("chat.overview.label")}
        className="flex flex-col"
      >
        {conversations.map((conversation) => (
          <li key={conversation.friend.id}>
            <ConversationRow
              conversation={conversation}
              onOpen={onOpen}
            />
          </li>
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          type="button"
          variant="outline"
          className="self-center"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? t("chat.loadingMore") : t("chat.overview.loadMore")}
        </Button>
      ) : null}
    </div>
  )
}
