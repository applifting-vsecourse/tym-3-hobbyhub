import { useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type { MembershipDecisionKind } from "@/features/group/api/membershipRequestMutations"
import type { PendingMembershipRequest } from "@/features/group/api/membershipRequestSchemas"
import { DecideForm } from "@/features/group/components/manage/DecideMembershipRequestSheet/DecideForm"

type DecideMembershipRequestSheetProps = {
  /** The request to decide and how; null when the sheet is closed. */
  deciding: { request: PendingMembershipRequest; decision: MembershipDecisionKind } | null
  isPending: boolean
  onClose: () => void
  /** Decides with the optional message; the sheet closes once it resolves. */
  onDecide: (message: string | undefined) => Promise<void>
}

/**
 * Schválení nebo zamítnutí žádosti o členství (F-07.3, #153), with an optional
 * message for the applicant. A rejection is final for the group (ADR-0014).
 */
export function DecideMembershipRequestSheet({
  deciding,
  isPending,
  onClose,
  onDecide,
}: DecideMembershipRequestSheetProps) {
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
      title={t(`groups.manage.${decision}.title`)}
      hasCloseButton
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
            {t(`groups.manage.${decision}.confirm`)}
          </Button>
          <Button
            variant="ghost"
            onClick={onClose}
          >
            {t(`groups.manage.${decision}.cancel`)}
          </Button>
        </>
      }
    >
      {shown ? (
        <DecideForm
          // A new request or decision starts with an empty message.
          key={`${shown.request.id}-${shown.decision}`}
          formId={formId}
          decision={shown.decision}
          applicantName={shown.request.applicant.name}
          isPending={isPending}
          onSubmit={onDecide}
        />
      ) : null}
    </ResponsiveSheet>
  )
}
