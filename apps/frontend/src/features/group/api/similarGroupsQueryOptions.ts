import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { groupKeys } from "@/features/group/api/groupKeys"
import { groupSchema } from "@/features/group/api/groupSchemas"

const similarGroupsSchema = z.object({ items: z.array(groupSchema) })

/** `viewerId` is who is signed in, or null: the viewer's own groups are left out. */
export const similarGroupsQueryOptions = (id: string, viewerId: string | null) =>
  queryOptions({
    queryKey: groupKeys.similar(id, viewerId),
    queryFn: async () =>
      similarGroupsSchema.parse(await api.get(`groups/${id}/similar`).json()).items,
  })
