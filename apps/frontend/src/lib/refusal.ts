import { z } from "zod"

import { HTTPError } from "@/lib/api-client"

const refusalSchema = z.object({ violations: z.array(z.string()) })

/** Whether the server refused (400) with this `violations` code. */
export function isRefusedFor(error: unknown, violation: string): boolean {
  if (!(error instanceof HTTPError) || error.response.status !== 400) return false
  // ky has already read the body into `error.data`; the response itself can
  // no longer be read.
  const refusal = refusalSchema.safeParse(error.data)
  return refusal.success && refusal.data.violations.includes(violation)
}
