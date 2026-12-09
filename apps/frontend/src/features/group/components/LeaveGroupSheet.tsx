import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

type LeaveGroupSheetProps = {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  groupName: string
  isLeaving: boolean
  hasFailed: boolean
  onConfirm: () => void
}

/** Asks before a member leaves a group. Not red: they can join again. */
export function LeaveGroupSheet({
  isOpen,
  onOpenChange,
  groupName,
  isLeaving,
  hasFailed,
  onConfirm,
}: LeaveGroupSheetProps) {
  const { t } = useTranslation()
  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={t("groups.detail.membership.leaveTitle")}
      description={t("groups.detail.membership.leaveText", { name: groupName })}
      footer={
        <>
          <Button
            type="button"
            disabled={isLeaving}
            onClick={onConfirm}
          >
            {isLeaving ? (
              <Loader2
                aria-hidden
                className="size-4 animate-spin"
              />
            ) : null}
            {t("groups.detail.membership.leaveConfirm")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t("groups.detail.membership.leaveStay")}
          </Button>
        </>
      }
    >
      {hasFailed ? (
        <p
          role="alert"
          className="typo-small text-destructive"
        >
          {t("groups.detail.membership.leaveFailed")}
        </p>
      ) : null}
    </ResponsiveSheet>
  )
}
