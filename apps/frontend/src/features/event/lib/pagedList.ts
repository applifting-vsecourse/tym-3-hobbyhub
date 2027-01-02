import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query"

/** What a list on the screen needs to know about its paged query. */
export type PagedList<T> = {
  items: T[]
  /** Everything on the list, which can be more than the rows loaded. */
  total: number
  isLoading: boolean
  /** The rows are those of the previous filter while the new ones load. */
  isStale: boolean
  error: Error | null
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
  onReload: () => void
  /** Retries what failed after rows were loaded: the next page or a reload. */
  onRetry: () => void
}

type Pages<T> = InfiniteData<{ items: T[]; total: number }>

/** All loaded rows of an infinite query and what the button under them needs. */
export function toPagedList<T>(query: UseInfiniteQueryResult<Pages<T>, Error>): PagedList<T> {
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    total: query.data?.pages[0]?.total ?? 0,
    isLoading: query.isLoading,
    isStale: query.isPlaceholderData,
    error: query.error,
    // No next page of the previous filter while the new one loads.
    hasMore: query.hasNextPage && !query.isPlaceholderData,
    isLoadingMore: query.isFetchingNextPage,
    // A running fetch is not cancelled by a second ask for the same page.
    onLoadMore: () => void query.fetchNextPage({ cancelRefetch: false }),
    onReload: () => void query.refetch(),
    // Retry what failed: the next page, or the reload that went wrong.
    onRetry: () =>
      void (query.isFetchNextPageError
        ? query.fetchNextPage({ cancelRefetch: false })
        : query.refetch()),
  }
}
