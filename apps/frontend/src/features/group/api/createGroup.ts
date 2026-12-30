import { z } from "zod"

import { api } from "@/lib/api-client"
import { errorDetailsOf, isRefusedFor } from "@/lib/apiError"
import { rethrowEmailNotVerified } from "@/lib/emailNotVerified"

import { groupSchema, type CreateGroupInput, type Group } from "@/features/group/api/groupSchemas"

const groupLimitSchema = z.object({
  groups: z.array(z.object({ id: z.string(), name: z.string() })).min(1),
})

/** Without premium only so many groups may be owned; `groups` are the ones that are. */
export class GroupLimitError extends Error {
  constructor(readonly groups: Pick<Group, "id" | "name">[]) {
    super("GROUP_LIMIT_REACHED")
    this.name = "GroupLimitError"
  }
}

export async function createGroup(input: CreateGroupInput): Promise<Group> {
  try {
    const json = await api.post("groups", { json: input }).json()
    return groupSchema.parse(json)
  } catch (error) {
    if (isRefusedFor(error, "GROUP_LIMIT_REACHED")) {
      const details = errorDetailsOf(error, groupLimitSchema)
      if (details) throw new GroupLimitError(details.groups)
    }
    // Founding a group needs a verified e-mail.
    rethrowEmailNotVerified(error)
  }
}
