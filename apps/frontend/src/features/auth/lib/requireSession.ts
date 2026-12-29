import type { QueryClient } from "@tanstack/react-query"
import { redirect, type ParsedLocation } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"

import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { encodeRedirectUri } from "@/features/auth/lib/redirect"

/**
 * A route loader's gate for the signed-in: without a session it sends the
 * visitor to sign in and back here afterwards. `_ProtectedPages` uses it, and
 * so does a route outside it that needs a shell of its own.
 */
export async function requireSession({
  context,
  location,
}: {
  context: { queryClient: QueryClient }
  location: ParsedLocation
}): Promise<void> {
  const session = await context.queryClient.ensureQueryData(authSessionQueryOptions())
  if (session) return
  context.queryClient.clear()
  throw redirect({
    to: ROUTES.login,
    search: { from: encodeRedirectUri(location) },
  })
}
