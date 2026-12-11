import { useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type { PendingRequest } from "@/features/participation-request/api/participationRequestSchemas"
import { DecideForm } from "@/features/participation-request/components/DecideRequestSheet/DecideForm"
import type { RequestDecision } from "@/features/participation-request/components/DecideRequestSheet/requestDecision"

type DecideRequestSheetProps = {
  /** The request being decided and how; null when the sheet is closed. */
  deciding: { request: PendingRequest; decision: RequestDecision } | null
  isPending: boolean
  /** Why the last attempt failed, from the page's mutation. */
  errorMessage: string | null
  /** Throws when the decision fails, so the form keeps the typed message. */
  onConfirm: (message: string | undefined) => Promise<void>
  onClose: () => void
}

/**
 * Schválení nebo zamítnutí žádosti (F-05.7, #153): an optional message for the
 * applicant either way, and on a rejection a warning that it is final.
 */
export function DecideRequestSheet({
  deciding,
  isPending,
  errorMessage,
  onConfirm,
  onClose,
}: DecideRequestSheetProps) {
  const { t } = useTranslation()
  const formId = useId()
  // While the sheet animates out, it keeps showing the request it closed on.
  const [shown, setShown] = useState(deciding)
  if (deciding !== null && deciding !== shown) setShown(deciding)
  const decision = shown?.decision ?? "reject"

  return (
    <ResponsiveSheet
      isOpen={deciding !== null}
      onOpenChange={(isOpening) => {
        if (!isOpening) onClose()
      }}
      title={t(`participationRequests.${decision}.title`)}
      hasCloseButton
      // The message field must stay above the buttons with the keyboard open.
      isFooterScrolling
      footer={
        <>
          <Button
            type="submit"
            form={formId}
            variant={decision === "reject" ? "destructive" : "default"}
            disabled={isPending}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t(`participationRequests.${decision}.confirm`)}
          </Button>
          <Button
            variant="ghost"
            onClick={onClose}
          >
            {t(`participationRequests.${decision}.cancel`)}
          </Button>
        </>
      }
    >
      {shown ? (
        // A form per request and decision: a message typed for one never
        // carries over.
        <DecideForm
          key={`${shown.request.id}-${shown.decision}`}
          formId={formId}
          decision={shown.decision}
          applicantName={shown.request.applicant.name}
          isPending={isPending}
          errorMessage={errorMessage}
          onSubmit={onConfirm}
        />
      ) : null}
    </ResponsiveSheet>
  )
}
