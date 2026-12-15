import { useMutation, useQueryClient } from "@tanstack/react-query"

import { adminKeys } from "@/features/admin/api/adminKeys"
import { adminAuthClient } from "@/features/admin/lib/admin-auth-client"

type AdminSignInInput = { email: string; password: string; rememberMe?: boolean }

/**
 * Carries BetterAuth's code and status, so the page can say what went wrong
 * (sign-in, setting a password, asking for a link).
 */
export class AdminAuthError extends Error {
  readonly code: string | undefined
  readonly status: number | undefined

  constructor(code: string | undefined, status: number | undefined, message?: string) {
    super(message ?? code ?? "Admin auth failed")
    this.code = code
    this.status = status
  }
}

/**
 * ADR-0046: `isCodeNeeded` when the administrator has MFA; no session exists
 * until the code from the app (or a backup code) is entered.
 */
export function useAdminSignIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      email,
      password,
      rememberMe = false,
    }: AdminSignInInput): Promise<{ isCodeNeeded: boolean }> => {
      const { data, error } = await adminAuthClient.signIn.email({ email, password, rememberMe })
      if (error) throw new AdminAuthError(error.code, error.status, error.message)
      return {
        isCodeNeeded:
          data !== null && "twoFactorRedirect" in data && data.twoFactorRedirect === true,
      }
    },
    onSuccess: async () => {
      // The next page's loader reads the session; refetch it even when inactive.
      await queryClient.invalidateQueries({ queryKey: adminKeys.session(), refetchType: "all" })
    },
  })
}

/** "Zapomenuté heslo": the answer is the same whether the address is known. */
export function useAdminRequestPasswordReset() {
  return useMutation({
    mutationFn: async ({ email }: { email: string }) => {
      const { error } = await adminAuthClient.requestPasswordReset({ email })
      if (error) throw new AdminAuthError(error.code, error.status, error.message)
    },
  })
}

/** The link from the invitation or the reset e-mail sets the password. */
export function useAdminResetPassword() {
  return useMutation({
    mutationFn: async ({ token, newPassword }: { token: string; newPassword: string }) => {
      const { error } = await adminAuthClient.resetPassword({ token, newPassword })
      if (error) throw new AdminAuthError(error.code, error.status, error.message)
    },
  })
}

export type MfaCodeKind = "totp" | "backup"

/**
 * ADR-0046: the code after the password, and the first code that confirms
 * the setup. Either way the session (and whether MFA is on) changes.
 */
export function useAdminVerifyCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ code, kind }: { code: string; kind: MfaCodeKind }) => {
      const { error } =
        kind === "totp"
          ? await adminAuthClient.twoFactor.verifyTotp({ code })
          : await adminAuthClient.twoFactor.verifyBackupCode({ code })
      if (error) throw new AdminAuthError(error.code, error.status, error.message)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.session(), refetchType: "all" })
    },
  })
}

/** ADR-0046: the password again, then the secret for the app and the backup codes. */
export function useAdminEnableMfa() {
  return useMutation({
    mutationFn: async ({ password }: { password: string }) => {
      const { data, error } = await adminAuthClient.twoFactor.enable({ password, method: "totp" })
      if (error) throw new AdminAuthError(error.code, error.status, error.message)
      if (data.method !== "totp") throw new AdminAuthError(undefined, undefined)
      return { totpUri: data.totpURI, backupCodes: data.backupCodes }
    },
  })
}
