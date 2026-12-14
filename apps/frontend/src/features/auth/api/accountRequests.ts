import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { errorDetailsOf, isRefusedFor, refusalOf } from "@/lib/apiError"

import { accountKeys } from "@/features/auth/api/accountKeys"
import {
  deletionBlockedDetailsSchema,
  deletionCheckSchema,
  deletionViolationSchema,
  type DeleteAccountInput,
  type DeletionBlocker,
} from "@/features/auth/api/accountSchemas"

// #307, ADR-0036: always the session's own account.

/** The ZIP with the person's own data, one CSV per area. */
export const downloadAccountData = async () => api.get("account/export").blob()

export const getDeletionCheck = async () =>
  deletionCheckSchema.parse(await api.get("account/deletion").json())

export const deletionCheckQueryOptions = () =>
  queryOptions({
    queryKey: accountKeys.deletion(),
    queryFn: getDeletionCheck,
    // Organizing changes elsewhere; ask each time the sheet opens.
    staleTime: 0,
  })

export type DeletionRefusal =
  | "PASSWORD_REQUIRED"
  | "WRONG_PASSWORD"
  | "CONFIRMATION_WORD_MISMATCH"
  | "TOO_MANY_ATTEMPTS"
  | "BLOCKED"

/** The server refused for a reason the sheet can explain. */
export class AccountDeletionRefusedError extends Error {
  constructor(
    readonly reason: DeletionRefusal,
    readonly blockers: DeletionBlocker[] = [],
  ) {
    super(reason)
    this.name = "AccountDeletionRefusedError"
  }
}

export const deleteAccount = async (input: DeleteAccountInput) => {
  try {
    await api.post("account/deletion", { json: input })
  } catch (error) {
    if (isRefusedFor(error, "DELETION_BLOCKED")) {
      const details = errorDetailsOf(error, deletionBlockedDetailsSchema)
      throw new AccountDeletionRefusedError("BLOCKED", details?.blockers ?? [])
    }
    const [violation] = refusalOf(error, deletionViolationSchema) ?? []
    if (violation) throw new AccountDeletionRefusedError(violation)
    throw error
  }
}
