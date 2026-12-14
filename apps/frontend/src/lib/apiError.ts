import type { TFunction } from "i18next"
import { HTTPError } from "ky"
import { z } from "zod"

/**
 * #374: the one body of every failed API request (`ApiErrorBody` on the
 * backend). `code` is the main reason, `violations` every reason at once;
 * `message` is English for developers and is never shown.
 */
export const apiErrorBodySchema = z.object({
  statusCode: z.number(),
  code: z.string(),
  violations: z.array(z.string()).min(1),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
})
export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>

/** The body of a failed API request, or null for anything else (offline, a bug). */
export function apiErrorOf(error: unknown): ApiErrorBody | null {
  if (!(error instanceof HTTPError)) return null
  // ky has already read the body into `error.data`; the response itself can
  // no longer be read.
  const body = apiErrorBodySchema.safeParse(error.data)
  return body.success ? body.data : null
}

/** Every reason the server gave, or none. */
export const errorCodesOf = (error: unknown): string[] => apiErrorOf(error)?.violations ?? []

/** Whether the server refused with this code, among others. */
export const isRefusedFor = (error: unknown, code: string): boolean =>
  errorCodesOf(error).includes(code)

/**
 * The reasons of a refusal the caller can explain: every code is one of
 * `codes`. Null for any other failure, which the caller lets through.
 */
export function refusalOf<T extends string>(error: unknown, codes: z.ZodType<T>): T[] | null {
  const body = apiErrorOf(error)
  if (!body) return null
  const known = z.array(codes).safeParse(body.violations)
  return known.success ? known.data : null
}

/** The data next to the reason (`details`), e.g. what blocks deleting an account. */
export function errorDetailsOf<T>(error: unknown, schema: z.ZodType<T>): T | null {
  const details = schema.safeParse(apiErrorOf(error)?.details)
  return details.success ? details.data : null
}

/**
 * The sentence for a failure, in one place: the feature's own sentence of the
 * code (`${scope}.${code}`) where it says it better in its context, else the
 * shared `errors.codes.${code}`, else a general one.
 */
export function errorText(t: TFunction, error: unknown, scope?: string): string {
  const code = apiErrorOf(error)?.code
  const keys = [
    ...(code && scope ? [`${scope}.${code}`] : []),
    ...(code ? [`errors.codes.${code}`] : []),
    "errors.generic.description",
  ]
  // i18next tries the keys in order. They are built from the server's codes,
  // so the typed keys cannot check them; a missing one falls through.
  return (t as unknown as (keys: string[]) => string)(keys)
}
