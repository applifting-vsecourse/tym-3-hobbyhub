import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { languageOf, toAccountLanguage } from "@/i18n/resources"
import { authKeys } from "@/lib/auth-keys"
import type { Gender } from "@/lib/gender"

import { authClient } from "@/features/auth/lib/auth-client"
import { AuthError } from "@/features/auth/lib/authErrors"
import { redirectTarget } from "@/features/auth/lib/redirect"
import { verifyEmailCallbackUrl } from "@/features/auth/lib/verifyEmailUrl"

export type SignUpInput = {
  /** The unique nickname; the account's name is always the same. */
  username: string
  email: string
  password: string
  gender: Gender
  /** Only the year, never the full date. */
  birthYear: number
  /** The user confirmed being 18 or older. */
  adulthoodConfirmed: boolean
  termsAccepted: boolean
}

type SignUpVariables = SignUpInput & {
  /** The page the visitor wanted, as the sign-up page got it in `from`. */
  from?: string
}

export function useSignUp() {
  const queryClient = useQueryClient()
  const { i18n } = useTranslation()

  return useMutation({
    mutationFn: async ({ from, ...input }: SignUpVariables) => {
      // BetterAuth handles the whole flow (and signs the user in by default).
      // Gender, year of birth and the consents are read by the backend's registration
      // hook; the typed sign-up body does not list them, hence the variable.
      const body = {
        ...input,
        // BetterAuth requires a name; the server makes it a copy of the
        // nickname whatever is sent (ADR-0025).
        name: input.username,
        // The account speaks the language its sign-up was filled in.
        preferredLanguage: toAccountLanguage(languageOf(i18n.resolvedLanguage)),
        // Where the link in the verification e-mail ends. Without it BetterAuth
        // redirects to `/` on the backend, which has no page. It leads back
        // to the page the visitor wanted, if there was one.
        callbackURL: verifyEmailCallbackUrl(from ? redirectTarget(from, ROUTES.home) : undefined),
      }
      const { error } = await authClient.signUp.email(body)
      if (error) throw new AuthError(error.code, error.message, error.status)
    },
    onSuccess: async () => {
      // Nothing on the sign-up page uses the session; see useSignIn.
      await queryClient.invalidateQueries({
        queryKey: authKeys.session(),
        refetchType: "all",
      })
    },
  })
}
