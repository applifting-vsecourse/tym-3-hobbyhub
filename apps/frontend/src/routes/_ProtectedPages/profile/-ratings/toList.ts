import type { UseInfiniteQueryResult } from "@tanstack/react-query"

import type { RatingsList } from "@/features/rating/components/ratingsList"

/** A part's view of its infinite query: all loaded rows and what the buttons need. */
export function toList<T>(
  query: UseInfiniteQueryResult<{ pages: { items: T[] }[] }, Error>,
): RatingsList<T> {
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isLoading: query.isPending,
    error: query.error,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    onLoadMore: () => void query.fetchNextPage(),
    // A failed first load is asked for again; a failed next page only that page.
    onRetry: () => void (query.data ? query.fetchNextPage() : query.refetch()),
  }
}
