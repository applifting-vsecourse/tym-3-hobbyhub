import { HTTPError } from "ky"

import type { ApiErrorBody } from "@/lib/apiError"

type Options = { status?: number; details?: Record<string, unknown> }

/** #374: the API's body of a failure with these codes, the first one its `code`. */
export const apiErrorBody = (
  violations: [string, ...string[]],
  { status = 400, details }: Options = {},
): ApiErrorBody => ({
  statusCode: status,
  code: violations[0],
  violations,
  message: violations.join(", "),
  ...(details ? { details } : {}),
})

/**
 * A failed request as ky hands it to the caller: the body already read into
 * `data`, as ky does before the error reaches anyone.
 */
export const apiRefusal = (violations: [string, ...string[]], options: Options = {}): HTTPError => {
  const status = options.status ?? 400
  const error = new HTTPError(
    new Response("{}", { status }),
    new Request("http://localhost/api/test"),
    {} as never,
  )
  return Object.assign(error, { data: apiErrorBody(violations, { ...options, status }) })
}
