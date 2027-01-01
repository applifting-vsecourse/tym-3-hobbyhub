import { useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import { useLeaveSubstitutes } from "@/features/participation-request/hooks/useLeaveSubstitutes"

type LeaveSubstitutesProps = {
  eventId: string
  /** Refreshes the page around the place once it was given up. */
  onChange?: () => Promise<unknown>
  /** After it succeeded, e.g. to leave a page the person may no longer see. */
  onLeft?: () => void
}

/**
 * Leaving the substitutes, asked once more: the place in the line is
 * gone for good, and signing up again puts the person at its end.
 */
export function LeaveSubstitutes({ eventId, onChange, onLeft }: LeaveSubstitutesProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const leave = useLeaveSubstitutes(onChange)

  const confirm = async () => {
    try {
      await leave.mutateAsync(eventId)
      setIsOpen(false)
      toast.success(t("participationRequests.substitute.leave.done"))
      onLeft?.()
    } catch {
      toast.error(t("participationRequests.substitute.leave.failed"))
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setIsOpen(true)}
      >
        {t("participationRequests.substitute.leave.action")}
      </Button>
      <ResponsiveSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={t("participationRequests.substitute.leave.title")}
        hasCloseButton
        footer={
          <>
            <Button
              disabled={leave.isPending}
              onClick={() => void confirm()}
            >
              {leave.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("participationRequests.substitute.leave.confirm")}
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsOpen(false)}
            >
              {t("participationRequests.substitute.leave.keep")}
            </Button>
          </>
        }
      >
        <p className="rounded-lg bg-muted p-4 typo-body text-foreground">
          {t("participationRequests.substitute.leave.text")}
        </p>
      </ResponsiveSheet>
    </>
  )
}
