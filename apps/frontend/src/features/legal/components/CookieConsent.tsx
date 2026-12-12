import { useState } from "react"
import { useTranslation } from "react-i18next"

import { CookieBanner } from "@/components/hobbyhub/CookieBanner"

import { needsCookieConsent, saveCookieConsent } from "@/features/legal/lib/cookieConsent"
import { OPTIONAL_COOKIES, type OptionalCookie } from "@/features/legal/lib/optionalCookies"

type CookieConsentProps = {
  cookies?: readonly OptionalCookie[]
}

/**
 * #2, ADR-0047: the cookie banner over every page, only while there is an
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
    <div className="fixed inset-x-0 bottom-0 z-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:right-auto md:max-w-md">
      <CookieBanner
        purposes={cookies.map(({ labelKey }) => t(labelKey))}
        onAccept={() => answer(true)}
        onReject={() => answer(false)}
      />
    </div>
  )
}
