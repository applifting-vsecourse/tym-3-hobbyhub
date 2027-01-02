import { useQuery } from "@tanstack/react-query"

import { myRemindersQueryOptions } from "@/features/event/api/myEventsQueryOptions"

/** What `Reminders` needs to know about its query. Silent while it loads for the first time: most often nothing waits. */
export function useReminders(userId: string) {
  const query = useQuery(myRemindersQueryOptions(userId))

  return {
    reminders: query.data ?? [],
    error: query.error,
    // Another try starts as if it was the first one, only the failures stay counted.
    isRetrying: query.isPending && query.errorUpdateCount > 0,
    onRetry: () => void query.refetch(),
  }
}
