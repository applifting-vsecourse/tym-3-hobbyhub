import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { BoardPage } from "@/features/event-message/api/boardSchemas"
import { BoardMessageItem } from "@/features/event-message/components/Noticeboard/BoardMessageItem"

type BoardMessagesProps = {
  eventId: string
  pages: BoardPage[]
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
}

export function BoardMessages({
  eventId,
  pages,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: BoardMessagesProps) {
  const { t } = useTranslation()
  // A message that arrived meanwhile shifts the pages, so one may come twice.
  const messages = [
    ...new Map(pages.flatMap((page) => page.items).map((item) => [item.id, item])).values(),
  ]
  // The latest answer says how things stand now.
  const latest = pages.at(-1)
  const total = latest?.total ?? 0
  const isOpen = latest?.isOpen ?? false
  const isOrganizer = latest?.isOrganizer ?? false

  if (messages.length === 0) {
    return (
      <p className="typo-body text-muted-foreground">
        {t(isOrganizer ? "eventMessage.board.emptyOrganizer" : "eventMessage.board.empty")}
      </p>
    )
  }

  return (
    <>
      <ul className="flex flex-col">
        {messages.map((message) => (
          <BoardMessageItem
            key={message.id}
            eventId={eventId}
            message={message}
            isOpen={isOpen}
          />
        ))}
      </ul>
      {hasMore ? (
        <div className="flex flex-col items-center gap-2">
          <p className="typo-small text-muted-foreground">
            {t("eventMessage.board.shown", { shown: messages.length, count: total })}
          </p>
          <Button
            type="button"
            variant="outline"
            className="w-full max-md:h-11"
            disabled={isLoadingMore}
            onClick={onLoadMore}
          >
            {t("eventMessage.board.older")}
          </Button>
        </div>
      ) : null}
    </>
  )
}
