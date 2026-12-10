import { twoFactorClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

import { env } from "@/config/env"

// ADR-0010, #238: the administrators' sign-in, a separate BetterAuth instance
// with its own cookie. The whole URL, path included, because it is not the
// default `/api/auth`.
//
// ADR-0046: with `twoFactorClient` the sign-in answers `twoFactorRedirect`
// for an administrator with MFA; the page then asks for the code.
export const adminAuthClient = createAuthClient({
  baseURL: `${env.VITE_BETTER_AUTH_URL}/api/admin-auth`,
  plugins: [twoFactorClient()],
})
