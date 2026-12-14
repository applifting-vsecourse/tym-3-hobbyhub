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

// Why the server refuses to delete the account (#374: codes of a 400 or 429).
export const deletionViolationSchema = z.enum([
  "PASSWORD_REQUIRED",
  "WRONG_PASSWORD",
  "CONFIRMATION_WORD_MISMATCH",
  "TOO_MANY_ATTEMPTS",
])

/** `details` of DELETION_BLOCKED (409): what is still in the way. */
export const deletionBlockedDetailsSchema = z.object({
  blockers: z.array(deletionBlockerSchema),
})

export type DeleteAccountInput = { password: string } | { confirmation: string }
