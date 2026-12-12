import { z } from "zod"

const legalVersionSchema = z.object({
  version: z.string(),
  /** The first day the version is valid, YYYY-MM-DD. */
  effectiveFrom: z.iso.date(),
})

export const legalDocumentSchema = legalVersionSchema.extend({
  contentCs: z.string(),
  contentEn: z.string(),
  /** Every version valid so far, the one valid now first. */
  versions: z.array(legalVersionSchema),
})

export type LegalVersion = z.infer<typeof legalVersionSchema>

export type LegalDocument = z.infer<typeof legalDocumentSchema>

/** The search of `/terms` and `/privacy`: an older version, or the valid one. */
export const legalSearchSchema = z.object({
  version: z.string().min(1).max(20).optional().catch(undefined),
})
