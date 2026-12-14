import { useInfiniteQuery } from "@tanstack/react-query"

import { toList } from "@/routes/_ProtectedPages/profile/-ratings/toList"

import { receivedRatingsQueryOptions } from "@/features/rating/api/ratingQueryOptions"
import type { RatingDirection } from "@/features/rating/api/ratingSchemas"
import { ReceivedRatings } from "@/features/rating/components/ReceivedRatings"

export function ReceivedTab({ userId, direction }: { userId: string; direction: RatingDirection }) {
  const query = useInfiniteQuery(receivedRatingsQueryOptions(userId, direction))
  // The score and how the stars fell cover all ratings, so any page has them.
  const first = query.data?.pages[0]

  return (
    <ReceivedRatings
      ratedAs={direction === "TO_ORGANIZER" ? "asOrganizer" : "asParticipant"}
      list={toList(query)}
      summary={first ? { score: first.score, distribution: first.distribution } : null}
    />
  )
}
