import { useEffect, useId, useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"

import { MembershipRefusedError } from "@/features/group/api/membershipRequestMutations"
import type { ApplicantProfile } from "@/features/group/api/membershipRequestSchemas"
import { RequestForm } from "@/features/group/components/detail/MembershipRequestSheet/RequestForm"
import {
  useRequestMembership,
  useWithdrawMembershipRequest,
} from "@/features/group/hooks/useMembershipRequestMutations"

/** `form` asks, `sent` confirms a request waiting for the admins, `withdraw` confirms taking it back. */
export type MembershipSheetStep = "form" | "sent" | "withdraw"

type MembershipRequestSheetProps = {
  groupId: string
  /** What the admins will see of the applicant. */
  applicant: ApplicantProfile
  /** Which step is open; null when the sheet is closed. */
  step: MembershipSheetStep | null
  onStepChange: (step: MembershipSheetStep | null) => void
}

/**
 * Žádost o členství (F-07.3): ask with an optional message, see it sent, and
 * confirm withdrawing it. The page owns the sheet, so it stays open while the
 * membership panel under it switches to the pending request.
 */
export function MembershipRequestSheet({
  groupId,
  applicant,
  step,
  onStepChange,
}: MembershipRequestSheetProps) {
  const { t } = useTranslation()
  const formId = useId()
  const requestMembership = useRequestMembership()
  const withdraw = useWithdrawMembershipRequest()
  // While the sheet animates out, it keeps showing the step it closed on.
  const [shownStep, setShownStep] = useState<MembershipSheetStep>(step ?? "form")
  if (step !== null && step !== shownStep) setShownStep(step)

  // A new attempt starts without the error of the last one.
  const { reset: resetRequest } = requestMembership
  useEffect(() => {
    if (step === "form") resetRequest()
  }, [step, resetRequest])

  const close = () => onStepChange(null)

  const send = async (message: string | undefined) => {
    await requestMembership.mutateAsync({ groupId, message })
    onStepChange("sent")
  }

  const confirmWithdraw = async () => {
    try {
      await withdraw.mutateAsync(groupId)
      close()
      toast.success(t("groups.membershipRequest.withdraw.done"))
    } catch {
      toast.error(t("groups.membershipRequest.withdraw.failed"))
    }
  }

  const { error } = requestMembership
  const refusal =
    error instanceof MembershipRefusedError
      ? error.violations.find(
          (violation) =>
            violation === "IS_MEMBER" ||
            violation === "ALREADY_REQUESTED" ||
            violation === "REJECTED_BEFORE" ||
            violation === "BLOCKED_ADMIN",
        )
      : undefined
  const errorMessage = error
    ? refusal
      ? t(`groups.membershipRequest.refused.${refusal}`)
      : t("groups.membershipRequest.form.sendFailed")
    : null

  const steps: Record<MembershipSheetStep, { title: string; body: ReactNode; footer: ReactNode }> =
    {
      form: {
        title: t("groups.membershipRequest.form.title"),
        body: (
          <RequestForm
            formId={formId}
            applicant={applicant}
            isPending={requestMembership.isPending}
            errorMessage={errorMessage}
            onSubmit={send}
          />
        ),
        footer: (
          <>
            <Button
              type="submit"
              form={formId}
              disabled={requestMembership.isPending}
            >
              {requestMembership.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("groups.membershipRequest.form.submit")}
            </Button>
            <Button
              variant="ghost"
              onClick={close}
            >
              {t("groups.membershipRequest.form.cancel")}
            </Button>
          </>
        ),
      },
      sent: {
        title: t("groups.membershipRequest.sent.title"),
        body: (
          <div className="flex flex-col items-start gap-3 pb-1">
            <StatusBadge status="pending" />
            <p className="typo-body text-muted-foreground">
              {t("groups.membershipRequest.sent.text")}
            </p>
          </div>
        ),
        footer: (
          <>
            <Button onClick={close}>{t("groups.membershipRequest.sent.close")}</Button>
            <Button
              variant="ghost"
              onClick={() => onStepChange("withdraw")}
            >
              {t("groups.membershipRequest.sent.withdraw")}
            </Button>
          </>
        ),
      },
      withdraw: {
        title: t("groups.membershipRequest.withdraw.title"),
        body: (
          <p className="mb-1 rounded-lg bg-muted p-4 typo-body text-foreground">
            {t("groups.membershipRequest.withdraw.text")}
          </p>
        ),
        footer: (
          <>
            <Button onClick={close}>{t("groups.membershipRequest.withdraw.keep")}</Button>
            <Button
              variant="outline"
              disabled={withdraw.isPending}
              onClick={() => void confirmWithdraw()}
            >
              {withdraw.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("groups.membershipRequest.withdraw.confirm")}
            </Button>
          </>
        ),
      },
    }
  const shown = steps[shownStep]

  return (
    <ResponsiveSheet
      isOpen={step !== null}
      onOpenChange={(isOpening) => {
        if (!isOpening) close()
      }}
      title={shown.title}
      footer={shown.footer}
      hasCloseButton
      // The form has the message field; its buttons must not cover it.
      isFooterScrolling={shownStep === "form"}
    >
      {shown.body}
    </ResponsiveSheet>
  )
}
