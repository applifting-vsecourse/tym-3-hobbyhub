import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { QRCode } from "react-qr-code"
import { toast } from "sonner"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { useRevalidateOnLanguageChange } from "@/hooks/useRevalidateOnLanguageChange"

import { MfaCodeForm } from "@/features/admin/components/MfaCodeForm"
import {
  AdminAuthError,
  useAdminEnableMfa,
  useAdminVerifyCode,
} from "@/features/admin/hooks/useAdminSignIn"

const passwordSchema = (t: TFunction) =>
  z.object({ password: z.string().min(1, t("auth.validation.passwordRequired")) })

/** The key the app can take by hand, in groups of four like the apps show it. */
export const totpKeyOf = (totpUri: string): string =>
  (new URL(totpUri).searchParams.get("secret") ?? "").match(/.{1,4}/g)?.join(" ") ?? ""

const enableErrorOf = (t: TFunction, error: unknown): string => {
  if (error instanceof AdminAuthError) {
    if (error.status === 429) return t("auth.errors.tooManyRequests")
    if (error.code === "INVALID_PASSWORD") return t("admin.mfa.errors.wrongPassword")
  }
  return t("admin.mfa.errors.setupFailed")
}

export const codeErrorOf = (t: TFunction, error: unknown): string => {
  if (error instanceof AdminAuthError) {
    if (error.status === 429) return t("auth.errors.tooManyRequests")
    if (error.code === "ACCOUNT_TEMPORARILY_LOCKED") return t("admin.mfa.errors.locked")
    if (error.code === "INVALID_CODE") return t("admin.mfa.errors.wrongCode")
    if (error.code === "INVALID_BACKUP_CODE") return t("admin.mfa.errors.wrongBackupCode")
  }
  return t("admin.mfa.errors.verifyFailed")
}

type MfaSetupProps = {
  /** After the first code confirms it: MFA is on, the administration opens. */
  onDone: () => void | Promise<void>
}

/**
 * ADR-0046: an administrator without MFA sets it up before anything else in
 * the administration: the password again, the QR code for the app, the
 * backup codes, and the first code to confirm.
 */
export function MfaSetup({ onDone }: MfaSetupProps) {
  const { t } = useTranslation()
  const enable = useAdminEnableMfa()
  const verify = useAdminVerifyCode()
  const schema = useMemo(() => passwordSchema(t), [t])
  const form = useForm<{ password: string }>({
    resolver: zodResolver(schema),
    defaultValues: { password: "" },
  })
  useRevalidateOnLanguageChange(form)
  const [setup, setSetup] = useState<{ totpUri: string; backupCodes: string[] } | null>(null)

  if (!setup) {
    return (
      <AppForm
        form={form}
        onSubmit={async ({ password }) => setSetup(await enable.mutateAsync({ password }))}
        isGuarded={false}
        className="space-y-4"
      >
        {enable.error ? (
          <Alert variant="destructive">
            <AlertDescription>{enableErrorOf(t, enable.error)}</AlertDescription>
          </Alert>
        ) : null}
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("auth.fields.password")}</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={enable.isPending}
        >
          {enable.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("admin.mfa.setup.continue")}
        </Button>
      </AppForm>
    )
  }

  const key = totpKeyOf(setup.totpUri)
  const copyBackupCodes = async () => {
    try {
      await navigator.clipboard.writeText(setup.backupCodes.join("\n"))
      toast.success(t("admin.mfa.setup.copied"))
    } catch {
      toast.error(t("admin.mfa.setup.copyFailed"))
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="typo-h3 text-foreground">{t("admin.mfa.setup.scanTitle")}</h2>
        <p className="typo-body text-muted-foreground">{t("admin.mfa.setup.scanText")}</p>
        <div className="self-center rounded-lg border border-border bg-background p-4 text-foreground">
          <QRCode
            value={setup.totpUri}
            size={192}
            fgColor="currentColor"
            bgColor="transparent"
            title={t("admin.mfa.setup.qrLabel")}
          />
        </div>
        <p className="typo-small text-muted-foreground">
          {t("admin.mfa.setup.keyLabel")} <span className="break-all text-foreground">{key}</span>
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="typo-h3 text-foreground">{t("admin.mfa.setup.backupTitle")}</h2>
        <p className="typo-body text-muted-foreground">{t("admin.mfa.setup.backupText")}</p>
        <ul
          aria-label={t("admin.mfa.setup.backupTitle")}
          className="grid grid-cols-2 gap-2 rounded-lg border border-border p-4 typo-body text-foreground tabular-nums"
        >
          {setup.backupCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => void copyBackupCodes()}
        >
          {t("admin.mfa.setup.copy")}
        </Button>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="typo-h3 text-foreground">{t("admin.mfa.setup.confirmTitle")}</h2>
        <MfaCodeForm
          isLoading={verify.isPending}
          errorMessage={verify.error ? codeErrorOf(t, verify.error) : null}
          submitLabel={t("admin.mfa.setup.confirm")}
          onSubmit={async ({ code }) => {
            await verify.mutateAsync({ code, kind: "totp" })
            await onDone()
          }}
        />
      </section>
    </div>
  )
}
