import { z } from "zod"

import type { OptionalCookie } from "@/features/legal/lib/optionalCookies"

const STORAGE_KEY = "hobbyhub.cookieConsent"

const consentSchema = z.object({
  isAccepted: z.boolean(),
  /** The cookies the person was asked about. */
  ids: z.array(z.string()),
})

type CookieConsent = z.infer<typeof consentSchema>

// Storage can be missing, refuse (a private window) or hold something else;
// then the person has not answered.
function readConsent(): CookieConsent | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (consentSchema.safeParse(JSON.parse(raw)).data ?? null) : null
  } catch {
    return null
  }
}

export function saveCookieConsent(cookies: readonly OptionalCookie[], isAccepted: boolean) {
  const consent: CookieConsent = { isAccepted, ids: cookies.map(({ id }) => id) }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(consent))
  } catch {
    // Not remembered: the cookies stay off and the next visit asks again.
  }
}

/** Whether there is a cookie the person has not been asked about yet. */
export function needsCookieConsent(cookies: readonly OptionalCookie[]): boolean {
  const asked = readConsent()?.ids ?? []
  return cookies.some(({ id }) => !asked.includes(id))
}

/** Ask before setting an optional cookie; no answer is a no. */
export function hasCookieConsent(id: string): boolean {
  const consent = readConsent()
  return consent !== null && consent.isAccepted && consent.ids.includes(id)
}
