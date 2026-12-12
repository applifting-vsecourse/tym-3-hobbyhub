import { useInfiniteQuery } from "@tanstack/react-query"

import { myMembershipRequestsQueryOptions } from "@/features/group/api/membershipRequestQueryOptions"
import type { MyMembershipRequestSection } from "@/features/group/api/membershipRequestSchemas"

export function useSectionQuery(userId: string, section: MyMembershipRequestSection) {
  return useInfiniteQuery(myMembershipRequestsQueryOptions(userId, section))
}

export type SectionQuery = ReturnType<typeof useSectionQuery>
