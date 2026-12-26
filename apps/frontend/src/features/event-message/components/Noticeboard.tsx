import { useId } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Button } from "@/components/ui/button"

import { boardQueryOptions } from "@/features/event-message/api/boardRequests"
import { EventMessageAction } from "@/features/event-message/components/EventMessageAction"
import { BoardMessages } from "@/features/event-message/components/Noticeboard/BoardMessages"

/**
 * ADR-0052: "Nástěnka" on the event detail, for the organizers and the
 * people with a seat. The organizers write from here too.
 */
export function Noticeboard({
  eventId,
  userId,
  isOrganizer,
}: {
  eventId: string
  userId: string
  isOrganizer: boolean
}) {
  const { t } = useTranslation()
  const headingId = useId()
  const query = useInfiniteQuery(boardQueryOptions(eventId, userId))

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-border pt-6"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("eventMessage.board.title")}
      </h2>
      {isOrganizer ? (
        <EventMessageAction
          eventId={eventId}
          isEmbedded
        />
      ) : null}
      {query.data ? (
        <BoardMessages
          eventId={eventId}
          pages={query.data.pages}
          hasMore={query.hasNextPage}
          isLoadingMore={query.isFetchingNextPage}
          onLoadMore={() => void query.fetchNextPage()}
        />
      ) : query.isError ? (
        <div className="flex flex-col items-start gap-2">
          <p className="typo-small text-destructive">{t("eventMessage.board.loadError")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-md:h-11"
            onClick={() => void query.refetch()}
          >
            {t("eventMessage.retry")}
          </Button>
        </div>
      ) : (
        <Loader
          variant="seats"
          label={t("eventMessage.board.loading")}
        />
      )}
    </section>
  )
}
