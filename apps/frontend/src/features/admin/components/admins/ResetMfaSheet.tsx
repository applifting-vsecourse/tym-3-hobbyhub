import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type { Administrator } from "@/features/admin/api/adminSchemas"

type ResetMfaSheetProps = {
  /** Whose MFA to reset; null while the sheet is closed. */
  administrator: Administrator | null
  isPending: boolean
  error: unknown
  onClose: () => void
  onConfirm: (administrator: Administrator) => void
}

/**
 * ADR-0046: for a colleague who lost the app and the backup codes. It signs
 * them out, so it asks first.
 */
export function ResetMfaSheet({
  administrator,
  isPending,
  error,
  onClose,
  onConfirm,
}: ResetMfaSheetProps) {
  const { t } = useTranslation()
  const values = { name: administrator?.name ?? "" }

  return (
    <ResponsiveSheet
      isOpen={administrator !== null}
      onOpenChange={(isOpening) => {
        if (!isOpening) onClose()
      }}
      title={t("admin.mfa.reset.title", values)}
      hasCloseButton
      footer={
        administrator ? (
          <>
            <Button
              disabled={isPending}
              onClick={() => onConfirm(administrator)}
            >
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("admin.mfa.reset.confirm")}
            </Button>
            <Button
              variant="ghost"
              onClick={onClose}
            >
              {t("admin.mfa.reset.cancel")}
            </Button>
          </>
        ) : null
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        <p className="typo-body text-foreground">{t("admin.mfa.reset.text", values)}</p>
        {error ? (
          <p
            role="alert"
            className="typo-small text-destructive"
          >
            {t("admin.mfa.reset.failed")}
          </p>
        ) : null}
      </div>
    </ResponsiveSheet>
  )
}
