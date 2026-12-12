import { useInfiniteQuery } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { Button } from "@/components/ui/button"

import { friendsEventsQueryOptions } from "@/features/event/api/friendsEventsQueryOptions"
import { EventsLoadError } from "@/features/event/components/EventsLoadError"
import { FriendsEventRows } from "@/features/event/components/friends/FriendsEventRows"
import type { FriendsEventsProps } from "@/features/event/components/friends/friendsEventsProps"

/**
 * Akce přátel (#226): the upcoming events my friends go to or organize,
 * soonest first, 10 at a time. Each once, with which of my friends are there.
 */
export function FriendsEvents({ viewerId, activityLabel, now = new Date() }: FriendsEventsProps) {
  const { t } = useTranslation()
  const query = useInfiniteQuery(friendsEventsQueryOptions(viewerId))
  const items = query.data?.pages.flatMap((page) => page.items)

  if (query.isPending) {
    return (
      <div className="flex justify-center py-8">
        <Loader
          variant="ball"
          label={t("events.friendsEvents.loading")}
        />
      </div>
    )
  }
  // A failed next page keeps the loaded ones; only a first load fails here.
  if (query.isError && !items) {
    return (
      <EventsLoadError
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (!items || items.length === 0) {
    return <p className="typo-body text-muted-foreground">{t("events.friendsEvents.empty")}</p>
  }
  return (
    <>
      <FriendsEventRows
        items={items}
        activityLabel={activityLabel}
        now={now}
        label={t("events.friendsEvents.list")}
      />
      {query.hasNextPage ? (
        <div className="flex flex-col items-center gap-2">
          {query.isFetchNextPageError ? (
            <p
              role="alert"
              className="typo-small text-destructive"
            >
              {t("events.friendsEvents.loadMoreError")}
            </p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("events.friendsEvents.loadMore")}
          </Button>
        </div>
      ) : null}
    </>
  )
}
