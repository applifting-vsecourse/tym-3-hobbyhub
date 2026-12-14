import { useInfiniteQuery } from "@tanstack/react-query"

import { toList } from "@/routes/_ProtectedPages/profile/-ratings/toList"

import { givenRatingsQueryOptions } from "@/features/rating/api/ratingQueryOptions"
import { GivenRatings } from "@/features/rating/components/GivenRatings"

export function GivenTab({ userId }: { userId: string }) {
  return <GivenRatings list={toList(useInfiniteQuery(givenRatingsQueryOptions(userId)))} />
}
