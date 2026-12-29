import { useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { AccountLanguage } from "@/i18n/resources"
import type { Gender } from "@/lib/gender"

import { GoogleLogo } from "@/features/auth/components/GoogleButton/GoogleLogo"
import { authClient } from "@/features/auth/lib/auth-client"
import { AuthError, authErrorMessage } from "@/features/auth/lib/authErrors"

/** What a new account needs besides Google's own data. */
export type GoogleRegistration = {
  readonly username: string
  readonly gender: Gender
  /** The language the form is shown in, kept as the account's language. */
  readonly preferredLanguage: AccountLanguage
  readonly birthYear: number
  readonly adulthoodConfirmed: true
  readonly termsAccepted: true
}

type GoogleButtonProps = {
  /** The page the visitor came from; kept through Google and back. */
  readonly from?: string
  /**
   * Given on the sign-up page: collects and checks the registration fields
   * first (null = not valid yet) and makes Google create the account.
   * Without it the button only signs in an account that already exists.
   */
  readonly getRegistration?: () => Promise<GoogleRegistration | null>
}
// The backend lives on another origin, so the return addresses are absolute.
const addressOf = (path: string, from: string | undefined) =>
  `${window.location.origin}${path}${from ? `?from=${encodeURIComponent(from)}` : ""}`

/** "Continue with Google": leaves for Google and comes back signed in. */
export function GoogleButton({ from, getRegistration }: GoogleButtonProps) {
  const { t } = useTranslation()
  const [isPending, setIsPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const isSignUp = getRegistration !== undefined

  const handleClick = async () => {
    setErrorMessage(null)
    setIsPending(true)
    const registration = getRegistration ? await getRegistration() : undefined
    if (registration === null) {
      // The form shows what is missing.
      setIsPending(false)
      return
    }
    const { error } = await authClient.signIn.social({
      provider: "google",
      // The sign-in page sends on to where the visitor was going, or to an
      // unfinished onboarding first.
      callbackURL: addressOf(ROUTES.login, from),
      newUserCallbackURL: addressOf(ROUTES.onboarding, from),
      errorCallbackURL: addressOf(isSignUp ? ROUTES.signup : ROUTES.login, from),
      ...(registration ? { requestSignUp: true, additionalData: registration } : {}),
    })
    // On success the browser is already on its way to Google.
    if (error) {
      setErrorMessage(
        authErrorMessage(t, new AuthError(error.code, error.message, error.status), "googleFailed"),
      )
      setIsPending(false)
    }
  }

  return (
    <div className="space-y-3">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={isPending}
        onClick={handleClick}
      >
        {isPending ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <GoogleLogo />}
        {t("auth.google.button")}
      </Button>
    </div>
  )
}
