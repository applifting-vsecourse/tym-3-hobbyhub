import { Link } from "@tanstack/react-router"
import { Trans } from "react-i18next"

import { ROUTES } from "@/app/routes"

const linkClass = "font-medium text-foreground underline underline-offset-4"

/**
 * #2: what the registration asks for: consent to the terms, and that the person
 * has read the privacy policy (which is information, not something to agree to).
 */
export function LegalConsentText() {
  return (
    <Trans
      i18nKey="auth.signUp.terms"
      // Not <link>: that is a void HTML element, so it would drop the text.
      // Both in a new tab, so the half-filled form stays where it is.
      components={{
        terms: (
          <Link
            to={ROUTES.terms}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          />
        ),
        privacy: (
          <Link
            to={ROUTES.privacy}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          />
        ),
      }}
    />
  )
}
