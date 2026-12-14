import ky, { HTTPError, type BeforeErrorHook } from "ky"

import { env } from "@/config/env"
import { queryClient } from "@/config/react-query"
import { i18n } from "@/i18n"
import { apiErrorOf, errorText } from "@/lib/apiError"
import { authKeys } from "@/lib/auth-keys"

// Single shared HTTP client. Per the Applifting frontend playbook:
// - send credentials so better-auth's session cookie travels with every request
// - on 401 invalidate the auth session query so route loaders re-resolve auth
//   and redirect through the login flow
// - turn API errors into translated messages (see beforeError below)
//
// Paths are joined onto `prefix`, and a leading slash is normalised away, so
// both `api.get("events")` and `api.get("/events")` hit the same endpoint.

// #374: every failure of the API answers with a code (lib/apiError.ts). Put
// its translated sentence on the error, so a page that shows `error.message`
// never shows ky's "Request failed with status code 400" or the server's
// English. ky has already read the body into `error.data`; the response
// itself can no longer be read. Shared with the administration's client (#238).
export const readableNestError: BeforeErrorHook = ({ error }) => {
  if (!(error instanceof HTTPError)) return error
  // No body in the API's shape (a proxy, BetterAuth): keep ky's message.
  if (!apiErrorOf(error)) return error
  error.message = errorText(i18n.t, error)
  return error
}

export const api = ky.create({
  prefix: env.VITE_API_URL,
  credentials: "include",
  retry: { limit: 0 },
  hooks: {
    beforeError: [readableNestError],
    afterResponse: [
      ({ response }) => {
        if (response.status === 401) {
          void queryClient.invalidateQueries({ queryKey: authKeys.session() })
        }
      },
    ],
  },
})

export { HTTPError }
