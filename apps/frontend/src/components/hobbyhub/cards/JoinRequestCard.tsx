import { useId, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import {
  JoinRequestApplicant,
  type JoinRequestApplicantProps,
} from "@/components/hobbyhub/cards/JoinRequestApplicant"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type JoinRequestCardProps = JoinRequestApplicantProps & {
  message?: string | null
  /**
   * What approval changes, e.g. "Po schválení bude minimum splněno (8 z 8).",
   * or why it cannot happen, e.g. a full event.
   */
  outcome?: string
  /** A line about a decided request, e.g. "Schváleno 3. 11. 2026". */
  note?: string
  /** Approval is not possible now (a full event); the outcome says why. */
  isApproveDisabled?: boolean
  /** Without both handlers the card only shows the request (an event that has started). */
  onApprove?: () => void
  onReject?: () => void
  /** Other buttons for a card that is not decided, e.g. moving a substitute. */
  actions?: ReactNode
  isPending?: boolean
  className?: string
  /** What else the organizer does with the person, e.g. their attendance. */
  children?: ReactNode
}

/** Žádost o účast — what the organiser sees before approving a request. */
export function JoinRequestCard({
  message,
  outcome,
  note,
  isApproveDisabled = false,
  onApprove,
  onReject,
  actions,
  isPending = false,
  className,
  children,
  ...applicant
}: JoinRequestCardProps) {
  const { t } = useTranslation()
  const outcomeId = useId()

  return (
    <article
      className={cn(
        "flex w-full flex-col items-start gap-4 rounded-lg border border-border bg-card p-4",
        className,
      )}
    >
      <JoinRequestApplicant {...applicant} />

      {message ? (
        <p className="w-full rounded-md bg-muted p-3 typo-label break-words whitespace-pre-line text-secondary-foreground">
          {message}
        </p>
      ) : null}

      {onApprove && onReject ? (
        // Outline, not filled: a list of requests would otherwise show a
        // primary button per card (DESIGN.md: one primary action per screen).
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={onApprove}
            disabled={isPending || isApproveDisabled}
            aria-describedby={outcome ? outcomeId : undefined}
          >
            {t("hobbyhub.joinRequest.approve")}
          </Button>
          <Button
            variant="ghost"
            onClick={onReject}
            disabled={isPending}
          >
            {t("hobbyhub.joinRequest.reject")}
          </Button>
        </div>
      ) : (
        actions
      )}

      {children}

      {note ? <p className="typo-small text-muted-foreground">{note}</p> : null}

      {outcome ? (
        <p
          id={outcomeId}
          className="typo-small text-muted-foreground"
        >
          {outcome}
        </p>
      ) : null}
    </article>
  )
}
