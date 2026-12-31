import { useEffect, useId, useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import type {
  ApplicantProfile,
  ApprovalMode,
} from "@/features/participation-request/api/participationRequestSchemas"
import { JoinRefusedError } from "@/features/participation-request/api/requestToJoin"
import {
  CancelParticipationSheet,
  isSeatSheetStep,
  type SeatSheetStep,
} from "@/features/participation-request/components/CancelParticipationSheet"
import { RequestForm } from "@/features/participation-request/components/ParticipationRequestSheet/RequestForm"
import { SentFooter } from "@/features/participation-request/components/ParticipationRequestSheet/SentFooter"
import { SentView } from "@/features/participation-request/components/ParticipationRequestSheet/SentView"
import type { RequestedEvent } from "@/features/participation-request/components/RequestedEventRow"
import { useRequestToJoin } from "@/features/participation-request/hooks/useRequestToJoin"
import { refusalOf } from "@/features/participation-request/lib/joinPanel"

export type { RequestedEvent }

/**
 * `form` asks, `sent` confirms a request waiting for the organizer, `joined`
 * confirms a seat taken at once (automatic approval). `withdraw` and `cancel`
 * are the two ways out, which `CancelParticipationSheet` shows.
 */
export type RequestSheetStep = "form" | "sent" | "joined" | SeatSheetStep

type RequestStep = Exclude<RequestSheetStep, SeatSheetStep>

type ParticipationRequestSheetProps = {
  eventId: string
  /** The invite link a private event was opened with. */
  invite?: string
  event: RequestedEvent
  /** What the organizer will see of the applicant. */
  applicant: ApplicantProfile
  /** AUTOMATIC takes the seat on sending; MANUAL waits for the organizer. */
  approvalMode: ApprovalMode
  /** ADR-0051: the event is full, so sending makes a substitute. */
  willBeSubstitute: boolean
  /** Which step is open; null when the sheet is closed. */
  step: RequestSheetStep | null
  onStepChange: (step: RequestSheetStep | null) => void
  /** Refreshes the page around the request once it is sent, refused or withdrawn. */
  onChange?: () => Promise<unknown>
  /** The seat was taken at once: not a request, not a place among the substitutes. */
  onSeatTaken?: () => void
  /** After the request was withdrawn or the seat given back. */
  onLeft?: () => void
  /** The ad for gear, shown once the request is sent or the seat taken. */
  gearPrompt?: ReactNode
}

/**
 * Žádost o účast: ask with an optional message, see it sent, and
 * confirm withdrawing it. Zrušení účasti: give the seat back with a
 * required message to the organizers. With automatic approval the same form takes the seat
 * at once. The page owns the sheet, so it stays open while the seat
 * panel under it switches to the pending request or the seat.
 */
export function ParticipationRequestSheet({
  eventId,
  invite,
  event,
  applicant,
  approvalMode,
  willBeSubstitute,
  step,
  onStepChange,
  onChange,
  onSeatTaken,
  onLeft,
  gearPrompt,
}: ParticipationRequestSheetProps) {
  const { t } = useTranslation()
  const formId = useId()
  const requestToJoin = useRequestToJoin(onChange)
  // The way out is its own sheet, shared with the overview of applications.
  const requestStep = step !== null && !isSeatSheetStep(step) ? step : null
  // While the sheet animates out, it keeps showing the step it closed on.
  const [shownStep, setShownStep] = useState<RequestStep>(requestStep ?? "form")
  if (requestStep !== null && requestStep !== shownStep) setShownStep(requestStep)

  // A new attempt starts without the error of the last one.
  const { reset: resetRequest } = requestToJoin
  useEffect(() => {
    if (step === "form") resetRequest()
  }, [step, resetRequest])

  const close = () => onStepChange(null)

  const isAutomatic = approvalMode === "AUTOMATIC"
  // The keys of the texts that differ for a substitute (ADR-0051).
  const as = willBeSubstitute ? "Substitute" : ""
  // What the server did, not `willBeSubstitute`: the event is read again after
  // joining, so that one already speaks of the next person.
  const hasJoinedAsSubstitute = requestToJoin.data?.isSubstitute ?? false
  const joinedAs = hasJoinedAsSubstitute ? "Substitute" : ""

  // The server says which it was: approved means the seat is taken.
  const send = async (message: string | undefined) => {
    const request = await requestToJoin.mutateAsync({ eventId, message, invite })
    const isApproved = request.status === "APPROVED"
    onStepChange(isApproved ? "joined" : "sent")
    if (isApproved && !request.isSubstitute) onSeatTaken?.()
  }

  const { error } = requestToJoin
  const refusal = error instanceof JoinRefusedError ? refusalOf(error.violations) : null
  const errorMessage = error
    ? refusal
      ? t(`participationRequests.refused.${refusal}`)
      : t(
          isAutomatic
            ? "participationRequests.form.sendFailedAutomatic"
            : "participationRequests.form.sendFailed",
        )
    : null

  const steps: Record<RequestStep, { title: string; body: ReactNode; footer: ReactNode }> = {
    form: {
      title: t(
        isAutomatic
          ? `participationRequests.form.titleAutomatic${as}`
          : `participationRequests.form.title${as}`,
      ),
      body: (
        <RequestForm
          formId={formId}
          event={event}
          applicant={applicant}
          approvalMode={approvalMode}
          willBeSubstitute={willBeSubstitute}
          isPending={requestToJoin.isPending}
          errorMessage={errorMessage}
          onSubmit={send}
        />
      ),
      footer: (
        <>
          <Button
            type="submit"
            form={formId}
            disabled={requestToJoin.isPending}
          >
            {requestToJoin.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t(
              isAutomatic
                ? `participationRequests.form.submitAutomatic${as}`
                : `participationRequests.form.submit${as}`,
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={close}
          >
            {t("participationRequests.form.cancel")}
          </Button>
        </>
      ),
    },
    sent: {
      title: t("participationRequests.sent.title"),
      body: (
        <SentView
          event={event}
          text={t(`participationRequests.sent.text${as}`)}
          status="pending"
          gearPrompt={gearPrompt}
        />
      ),
      footer: (
        <SentFooter
          label={t("participationRequests.sent.withdraw")}
          onClick={() => onStepChange("withdraw")}
        />
      ),
    },
    joined: {
      title: t(`participationRequests.joined.title${joinedAs}`),
      body: (
        <SentView
          event={event}
          text={t(`participationRequests.joined.text${joinedAs}`)}
          status={hasJoinedAsSubstitute ? "substitute" : "approved"}
          gearPrompt={gearPrompt}
        />
      ),
      footer: (
        <SentFooter
          label={t("participationRequests.joined.close")}
          onClick={close}
        />
      ),
    },
  }
  const shown = steps[shownStep]

  return (
    <>
      <ResponsiveSheet
        isOpen={requestStep !== null}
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
      <CancelParticipationSheet
        eventId={eventId}
        event={event}
        step={step !== null && isSeatSheetStep(step) ? step : null}
        onStepChange={onStepChange}
        onChange={onChange}
        onLeft={onLeft}
      />
    </>
  )
}
