import { z } from "zod"

/** #307: what the person must hand over or cancel before deleting the account. */
export const deletionBlockerSchema = z.object({
  kind: z.enum(["EVENT", "GROUP", "PAYMENT"]),
  id: z.string(),
  name: z.string(),
  startAt: z.coerce.date().nullable(),
})

export type DeletionBlocker = z.infer<typeof deletionBlockerSchema>

/**
 * PASSWORD: the account has one. CONFIRMATION_WORD: it signs in only with
 * Google and confirms by typing the word.
 */
export const deletionCheckSchema = z.object({
  method: z.enum(["PASSWORD", "CONFIRMATION_WORD"]),
  blockers: z.array(deletionBlockerSchema),
})

export type DeletionCheck = z.infer<typeof deletionCheckSchema>

export const deletionRefusalSchema = z.object({
  violations: z.array(
    z.enum(["PASSWORD_REQUIRED", "WRONG_PASSWORD", "CONFIRMATION_WORD_MISMATCH"]),
  ),
})

export const deletionConflictSchema = z.object({
  blockers: z.array(deletionBlockerSchema),
})

export type DeleteAccountInput = { password: string } | { confirmation: string }
