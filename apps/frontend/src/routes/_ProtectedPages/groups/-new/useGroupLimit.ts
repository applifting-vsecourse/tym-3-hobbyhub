import { useQuery } from "@tanstack/react-query"

import { GroupLimitError } from "@/features/group/api/createGroup"
import { myGroupsQueryOptions } from "@/features/group/api/groupListQueryOptions"
import type { Group } from "@/features/group/api/groupSchemas"
import { useSubscription } from "@/features/premium/hooks/usePremium"

// The server decides (`FREE_OWNED_GROUPS_LIMIT` there); this only says so
// before the person fills in the whole form.
const FREE_OWNED_GROUPS = 1

/**
 * The groups that keep the person from founding another one without premium, or
 * null when nothing does. `refusal` is what the last attempt failed with: the
 * server's word goes before what the page knows.
 */
export function useGroupLimit(refusal: Error | null): Pick<Group, "id" | "name">[] | null {
  const subscription = useSubscription()
  const { data: mine = [] } = useQuery(myGroupsQueryOptions())
  if (refusal instanceof GroupLimitError) return refusal.groups
  if (subscription?.isPremium !== false) return null
  const owned = mine.filter(({ myRole, status }) => myRole === "OWNER" && status === "ACTIVE")
  return owned.length >= FREE_OWNED_GROUPS ? owned : null
}
