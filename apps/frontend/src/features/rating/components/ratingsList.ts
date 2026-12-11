/** What a part needs to know about its list, whatever loads it. */
export type RatingsList<T> = {
  items: T[]
  isLoading: boolean
  error: Error | null
  hasMore: boolean
  isLoadingMore: boolean
  onLoadMore: () => void
  /** Retries what failed: the first load or the next page. */
  onRetry: () => void
}
