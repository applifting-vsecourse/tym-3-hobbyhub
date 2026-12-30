import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"

import type { ApprovalMode } from "@/features/participation-request/api/participationRequestSchemas"
import { LeaveSubstitutes } from "@/features/participation-request/components/OwnRequestPanel/LeaveSubstitutes"
import type { OwnSeatView } from "@/features/participation-request/lib/joinPanel"

type OwnRequestPanelProps = {
  /** The organizer's own event shows `OrganizerPanel` instead. */
  view: Exclude<OwnSeatView, "organizer">
  /** With automatic approval nobody approved the seat; it was simply taken. */
  approvalMode: ApprovalMode
  /** Opens the confirmation to withdraw a pending request, which the page owns. */
  onWithdraw: () => void
  /**
   * Opens the dialog to cancel the seat, which the page owns. Absent
   * once the seat can no longer be cancelled: the event started or ended.
   */
  onCancel?: () => void
  /** The button to ask again, for someone who cancelled their seat. */
  rejoinAction?: ReactNode
  /** What the organizer wrote with the approval or the rejection. */
  decisionMessage?: string | null
  /** What the organizers marked on the seat, once they did. */
  hasAttended?: boolean | null
  /** ADR-0051: where the substitute stands in the line, 1 being next. */
  substitutePosition?: number | null
  /** Leaving the substitutes. Absent once the event started. */
  leaveSubstitutes?: {
    eventId: string
    onChange?: () => Promise<unknown>
    onLeft?: () => void
  }
}

const BADGES = {
  pending: "pending",
  approved: "approved",
  substitute: "substitute",
  cancelled: "cancelled",
  rejected: "rejected",
} as const

/** The signed-in person's own place in the event, shown instead of the free seat. */
export function OwnRequestPanel({
  view,
  approvalMode,
  onWithdraw,
  onCancel,
  rejoinAction,
  decisionMessage,
  hasAttended,
  substitutePosition,
  leaveSubstitutes,
}: OwnRequestPanelProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-accent p-4 text-accent-foreground">
      <StatusBadge
        status={BADGES[view]}
        className="self-start"
      />
      <p className="typo-small">
        {view === "approved" && approvalMode === "AUTOMATIC"
          ? t("participationRequests.approved.descriptionAutomatic")
          : t(`participationRequests.${view}.description`)}
      </p>
      {view === "substitute" && substitutePosition ? (
        <p className="typo-body font-medium">
          {t("participationRequests.substitute.position", { position: substitutePosition })}
        </p>
      ) : null}
      {decisionMessage ? (
        <dl className="flex flex-col gap-1">
          <dt className="typo-label">{t("participationRequests.decisionMessage")}</dt>
          <dd className="typo-body break-words whitespace-pre-line">{decisionMessage}</dd>
        </dl>
      ) : null}
      {view === "approved" && hasAttended != null ? (
        <p className="typo-label">
          {t(
            hasAttended
              ? "participationRequests.attendance.ownCame"
              : "participationRequests.attendance.ownMissed",
          )}
        </p>
      ) : null}
      {view === "pending" ? (
        <Button
          variant="outline"
          onClick={onWithdraw}
        >
          {t("participationRequests.pending.withdraw")}
        </Button>
      ) : null}
      {view === "approved" && onCancel ? (
        <>
          <p className="typo-small">{t("participationRequests.cancelRule")}</p>
          <Button
            variant="outline"
            onClick={onCancel}
          >
            {t("participationRequests.approved.cancel")}
          </Button>
        </>
      ) : null}
      {view === "substitute" && leaveSubstitutes ? (
        <LeaveSubstitutes {...leaveSubstitutes} />
      ) : null}
      {view === "cancelled" ? rejoinAction : null}
    </div>
  )
}
