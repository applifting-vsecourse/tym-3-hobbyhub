import { useId, useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { Loader2, RefreshCw } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppForm } from "@/components/form/AppForm"
import { Loader } from "@/components/hobbyhub/Loader"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import {
  AccountDeletionRefusedError,
  deletionCheckQueryOptions,
} from "@/features/auth/api/accountRequests"
import type { DeletionBlocker, DeletionCheck } from "@/features/auth/api/accountSchemas"
import { PasswordInput } from "@/features/auth/components/PasswordInput"
import { useDeleteAccount } from "@/features/auth/hooks/useAccountMutations"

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

/** What went wrong, in words. A blocked deletion shows its list instead. */
const deletionErrorOf = (t: TFunction, error: unknown): string | null => {
  if (!error) return null
  if (error instanceof AccountDeletionRefusedError) {
    switch (error.reason) {
      case "WRONG_PASSWORD":
        return t("account.delete.wrongPassword")
      case "PASSWORD_REQUIRED":
        return t("account.delete.passwordRequired")
      case "CONFIRMATION_WORD_MISMATCH":
        return t("account.delete.wordMismatch")
      case "TOO_MANY_ATTEMPTS":
        return t("account.delete.tooManyAttempts")
      case "BLOCKED":
        return null
    }
  }
  return t("account.delete.failed")
}

/**
 * #307, ADR-0036: "Smazat účet", at once and for good. The sheet first asks
 * the server what stops it (events and groups the person alone organizes),
 * then for the password, or the word SMAZAT from an account that signs in
 * only with Google.
 */
export function DeleteAccountSection() {
  const { t } = useTranslation()
  const headingId = useId()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 border-t border-border pt-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={headingId}
          className="typo-h3 text-foreground"
        >
          {t("account.delete.title")}
        </h2>
        <p className="typo-small text-muted-foreground">{t("account.delete.description")}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="self-start text-destructive max-md:h-11"
        onClick={() => setIsOpen(true)}
      >
        {t("account.delete.open")}
      </Button>
      {isOpen ? <DeleteAccountSheet onClose={() => setIsOpen(false)} /> : null}
    </section>
  )
}

function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const check = useQuery(deletionCheckQueryOptions())
  const deletion = useDeleteAccount()
  const refusal = deletion.error instanceof AccountDeletionRefusedError ? deletion.error : null
  // The server's newer list wins: something may have been published meanwhile.
  const blockers = refusal?.reason === "BLOCKED" ? refusal.blockers : (check.data?.blockers ?? [])

  return (
    <ResponsiveSheet
      isOpen
      onOpenChange={(isNowOpen) => {
        if (!isNowOpen && !deletion.isPending) onClose()
      }}
      title={t("account.delete.sheetTitle")}
      hasCloseButton
      isFooterScrolling
    >
      {check.isPending ? (
        <Loader
          variant="player"
          label={t("account.delete.loading")}
        />
      ) : check.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{t("account.delete.loadError")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="max-md:h-11"
              onClick={() => void check.refetch()}
            >
              <RefreshCw className="size-4" />
              {t("account.delete.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : blockers.length > 0 ? (
        <DeletionBlockers
          blockers={blockers}
          onClose={onClose}
        />
      ) : (
        <DeleteAccountForm
          method={check.data.method}
          isPending={deletion.isPending}
          error={deletionErrorOf(t, deletion.error)}
          onSubmit={(values) =>
            deletion.mutateAsync(
              check.data.method === "PASSWORD"
                ? { password: values.secret }
                : { confirmation: values.secret },
            )
          }
          onCancel={onClose}
        />
      )}
    </ResponsiveSheet>
  )
}

function DeletionBlockers({
  blockers,
  onClose,
}: {
  blockers: DeletionBlocker[]
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" })

  return (
    <div className="flex flex-col gap-4 pb-1">
      <p className="typo-body text-foreground">{t("account.delete.blockedIntro")}</p>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {blockers.map((blocker) => (
          <li
            key={`${blocker.kind}-${blocker.id}`}
            className="flex flex-col gap-0.5 py-3"
          >
            {blocker.kind === "PAYMENT" ? (
              <span className="typo-body font-medium text-foreground">
                {t("account.delete.blockerPayment")}
              </span>
            ) : blocker.kind === "EVENT" ? (
              <Link
                to="/events/$eventId"
                params={{ eventId: blocker.id }}
                className="typo-body font-medium text-foreground underline underline-offset-4"
              >
                {blocker.name}
              </Link>
            ) : (
              <Link
                to="/groups/$groupId"
                params={{ groupId: blocker.id }}
                className="typo-body font-medium text-foreground underline underline-offset-4"
              >
                {blocker.name}
              </Link>
            )}
            <span className="typo-small text-muted-foreground">
              {blocker.kind === "PAYMENT"
                ? t("account.delete.blockerPaymentHint")
                : blocker.kind === "EVENT" && blocker.startAt
                  ? t("account.delete.blockerEvent", { date: date.format(blocker.startAt) })
                  : t("account.delete.blockerGroup")}
            </span>
          </li>
        ))}
      </ul>
      {blockers.some((blocker) => blocker.kind !== "PAYMENT") ? (
        <p className="typo-small text-muted-foreground">{t("account.delete.blockedHint")}</p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={onClose}
      >
        {t("account.delete.close")}
      </Button>
    </div>
  )
}

function DeleteAccountForm({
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
