import type { ParseKeys } from "i18next"

/** A cookie, or anything else kept in the browser, the app works without. */
export type OptionalCookie = {
  /** Stable name; the person's answer is remembered for it. */
  id: string
  /** What it is for, in the words of the banner. */
  labelKey: ParseKeys
}

/**
 * #2, ADR-0047: the optional cookies the app uses: none, so the cookie banner
 * never shows. Whoever adds one (analytics, marketing) adds it here, which
 * turns the banner on; sets it only once `hasCookieConsent(id)` says yes; gives
 * the person a way to change their mind in Nastavení; and describes it in a new
 * version of the privacy policy.
 */
export const OPTIONAL_COOKIES: readonly OptionalCookie[] = []
