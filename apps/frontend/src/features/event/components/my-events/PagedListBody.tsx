import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { cn } from "@/lib/utils"

import { EventsLoadError } from "@/features/event/components/EventsLoadError"
import { LoadMore } from "@/features/event/components/my-events/LoadMore"
import type { PagedList } from "@/features/event/lib/pagedList"

/** The states of a paged list: loading, a failed first load, nothing, or the rows with "load more". */
export function PagedListBody<T>({
  list,
  empty,
  children,
}: {
  list: PagedList<T>
  empty?: ReactNode
  children: (items: T[]) => ReactNode
}) {
  const { t } = useTranslation()

  if (list.isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader
          variant="player"
          label={t("myEvents.loading")}
        />
      </div>
    )
  }
  if (list.error && list.items.length === 0) {
    return (
      <EventsLoadError
        error={list.error}
        onRetry={list.onReload}
      />
    )
  }
  if (list.items.length === 0) return empty ?? null

  return (
    <div
      aria-busy={list.isStale}
      // The previous list stays until the new one arrives; show that it is stale.
      className={cn("flex flex-col", list.isStale && "opacity-60 transition-opacity")}
    >
      {children(list.items)}
      {list.error ? (
        // A later page or a reload failed: keep what is loaded and retry just that.
        <EventsLoadError
          error={list.error}
          onRetry={list.onRetry}
        />
      ) : list.hasMore ? (
        <LoadMore
          isLoading={list.isLoadingMore}
          onLoadMore={list.onLoadMore}
        />
      ) : null}
    </div>
  )
}
