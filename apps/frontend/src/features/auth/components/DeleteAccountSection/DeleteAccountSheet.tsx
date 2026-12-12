import { useQuery } from "@tanstack/react-query"
import type { TFunction } from "i18next"
import { RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Loader } from "@/components/hobbyhub/Loader"
import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

import {
  AccountDeletionRefusedError,
  deletionCheckQueryOptions,
} from "@/features/auth/api/accountRequests"
import { DeleteAccountForm } from "@/features/auth/components/DeleteAccountSection/DeleteAccountForm"
import { DeletionBlockers } from "@/features/auth/components/DeleteAccountSection/DeletionBlockers"
import { useDeleteAccount } from "@/features/auth/hooks/useAccountMutations"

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

export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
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
