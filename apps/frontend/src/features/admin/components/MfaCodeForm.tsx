import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import type { MfaCodeKind } from "@/features/admin/hooks/useAdminSignIn"

/** ADR-0046: 6 digits from the app; a backup code as the server issued it. */
export const TOTP_DIGITS = 6
const TOTP_SLOTS = Array.from({ length: TOTP_DIGITS }, (_, index) => index)

const createSchema = (t: TFunction, kind: MfaCodeKind) =>
  z.object({
    code:
      kind === "totp"
        ? z.string().regex(/^\d{6}$/, t("admin.mfa.validation.totp"))
        : z.string().trim().min(1, t("admin.mfa.validation.backup")),
  })

type MfaCodeFormValues = { code: string }

type MfaCodeFormProps = {
  readonly isLoading: boolean
  readonly errorMessage?: string | null
  readonly submitLabel: string
  /** On the sign-in, a backup code stands in for a lost phone. */
  readonly canUseBackupCode?: boolean
  readonly onSubmit: (values: { code: string; kind: MfaCodeKind }) => void | Promise<void>
}

/** ADR-0046: the code from the authenticator app, or a backup code. */
export function MfaCodeForm({
  isLoading,
  errorMessage,
  submitLabel,
  canUseBackupCode = false,
  onSubmit,
}: MfaCodeFormProps) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<MfaCodeKind>("totp")
  const schema = useMemo(() => createSchema(t, kind), [t, kind])
  const form = useForm<MfaCodeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { code: "" },
  })
  useRevalidateOnLanguageChange(form)

  const switchTo = (next: MfaCodeKind) => {
    form.reset({ code: "" })
    setKind(next)
  }

  return (
    <AppForm
      form={form}
      onSubmit={({ code }) => onSubmit({ code: code.trim(), kind })}
      // A code lives 30 seconds; nothing to keep.
      isGuarded={false}
      className="space-y-4"
    >
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      <FormField
        key={kind}
        control={form.control}
        name="code"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {kind === "totp" ? t("admin.mfa.fields.totp") : t("admin.mfa.fields.backup")}
            </FormLabel>
            <FormControl>
              {kind === "totp" ? (
                <InputOTP
                  maxLength={TOTP_DIGITS}
                  inputMode="numeric"
                  pattern="^\d*$"
                  autoComplete="one-time-code"
                  {...field}
                >
                  <InputOTPGroup>
                    {TOTP_SLOTS.map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              ) : (
                <Input
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  {...field}
                />
              )}
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isLoading}
      >
        {isLoading ? <Loader2 className="size-4 animate-spin" /> : null}
        {submitLabel}
      </Button>

      {canUseBackupCode ? (
        <p className="text-center">
          <Button
            type="button"
            variant="link"
            onClick={() => switchTo(kind === "totp" ? "backup" : "totp")}
          >
            {kind === "totp" ? t("admin.mfa.useBackupCode") : t("admin.mfa.useTotp")}
          </Button>
        </p>
      ) : null}
    </AppForm>
  )
}
