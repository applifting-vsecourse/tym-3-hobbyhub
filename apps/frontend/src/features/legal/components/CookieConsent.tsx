import { useState } from "react"
import { useTranslation } from "react-i18next"

import { CookieBanner } from "@/components/hobbyhub/CookieBanner"

import { needsCookieConsent, saveCookieConsent } from "@/features/legal/lib/cookieConsent"
import { OPTIONAL_COOKIES, type OptionalCookie } from "@/features/legal/lib/optionalCookies"

type CookieConsentProps = {
  cookies?: readonly OptionalCookie[]
}

/**
 * ADR-0047: the cookie banner over every page, only while there is an
 * optional cookie the person has not answered about. Today there is none.
 */
export function CookieConsent({ cookies = OPTIONAL_COOKIES }: CookieConsentProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(() => needsCookieConsent(cookies))

  if (!isOpen) return null

  const answer = (isAccepted: boolean) => {
    saveCookieConsent(cookies, isAccepted)
    setIsOpen(false)
  }

  return (
    // The space below the banner lies over the BottomNav, which has to stay
    // clickable through it.
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pt-4 pb-above-bottom-nav md:right-auto md:max-w-md">
      <CookieBanner
        className="pointer-events-auto"
        purposes={cookies.map(({ labelKey }) => t(labelKey))}
        onAccept={() => answer(true)}
        onReject={() => answer(false)}
      />
    </div>
  )
}
