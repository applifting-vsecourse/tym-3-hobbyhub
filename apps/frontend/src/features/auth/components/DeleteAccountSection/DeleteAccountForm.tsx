import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import type { TFunction } from "i18next"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { PasswordInput } from "@/components/hobbyhub/fields/PasswordInput"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import type { DeletionCheck } from "@/features/auth/api/accountSchemas"

// BetterAuth's own limit for a password, as on the server.
const PASSWORD_MAX_LENGTH = 128

const createSchema = (t: TFunction, method: DeletionCheck["method"]) =>
  z.object({
    secret:
      method === "PASSWORD"
        ? z.string().min(1, t("account.delete.passwordRequired")).max(PASSWORD_MAX_LENGTH)
        : z
            .string()
            .trim()
            .refine(
              (value) => value.toUpperCase() === t("account.delete.word"),
              t("account.delete.wordMismatch"),
            ),
  })

type DeleteAccountValues = { secret: string }

export function DeleteAccountForm({
  method,
  isPending,
  error,
  onSubmit,
  onCancel,
}: {
  method: DeletionCheck["method"]
  isPending: boolean
  error: string | null
  onSubmit: (values: DeleteAccountValues) => Promise<unknown>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const schema = useMemo(() => createSchema(t, method), [t, method])
  const form = useForm<DeleteAccountValues>({
    resolver: zodResolver(schema),
    defaultValues: { secret: "" },
  })

  return (
    <AppForm
      form={form}
      onSubmit={onSubmit}
      // A half-typed password or word costs nothing to lose.
      isGuarded={false}
      className="flex flex-col gap-4 pb-1"
    >
      <div className="flex flex-col gap-2">
        <p className="typo-body text-foreground">{t("account.delete.warning")}</p>
        <p className="typo-small text-muted-foreground">{t("account.delete.exportHint")}</p>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <FormField
        control={form.control}
        name="secret"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {method === "PASSWORD"
                ? t("account.delete.passwordLabel")
                : t("account.delete.wordLabel", { word: t("account.delete.word") })}
            </FormLabel>
            <FormControl>
              {method === "PASSWORD" ? (
                <PasswordInput
                  autoComplete="current-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  disabled={isPending}
                  {...field}
                />
              ) : (
                <Input
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={isPending}
                  {...field}
                />
              )}
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          variant="destructive"
          className="w-full"
          disabled={isPending}
        >
          {isPending ? (
            <Loader2
              aria-hidden="true"
              className="size-4 animate-spin"
            />
          ) : null}
          {t("account.delete.confirm")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={isPending}
          onClick={onCancel}
        >
          {t("account.delete.cancel")}
        </Button>
      </div>
    </AppForm>
  )
}
