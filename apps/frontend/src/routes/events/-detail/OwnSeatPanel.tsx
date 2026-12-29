import type { ReactNode } from "react"

import type {
  ApprovalMode,
  MyRequestState,
} from "@/features/participation-request/api/participationRequestSchemas"
import { OrganizerPanel } from "@/features/participation-request/components/OrganizerPanel"
import { OwnRequestPanel } from "@/features/participation-request/components/OwnRequestPanel"
import type { RequestSheetStep } from "@/features/participation-request/components/ParticipationRequestSheet"
import { decisionMessageOf, type OwnSeatView } from "@/features/participation-request/lib/joinPanel"

type OwnSeatPanelProps = {
  eventId: string
  view: OwnSeatView
  approvalMode: ApprovalMode
  myRequest: MyRequestState | undefined
  /** The button to ask again, for someone who cancelled their seat. */
  joinAction: ReactNode
  onSheetStep: (step: RequestSheetStep) => void
  /** Refreshes the page once the place changed; absent when the page goes with it. */
  onChange?: () => Promise<unknown>
  /** After the place was given up on a page the person may no longer see. */
  onLeft?: () => void
}

/** The signed-in person's own place in the event, instead of the free seat. */
export function OwnSeatPanel({
  eventId,
  view,
  approvalMode,
  myRequest,
  joinAction,
  onSheetStep,
  onChange,
  onLeft,
}: OwnSeatPanelProps) {
  if (view === "organizer") return <OrganizerPanel eventId={eventId} />
  return (
    <OwnRequestPanel
      view={view}
      approvalMode={approvalMode}
      onWithdraw={() => onSheetStep("withdraw")}
      // Any time before the start, as the server says.
      onCancel={myRequest?.cancelViolations.length === 0 ? () => onSheetStep("cancel") : undefined}
      rejoinAction={joinAction}
      decisionMessage={myRequest ? decisionMessageOf(myRequest, view) : null}
      hasAttended={myRequest?.attended}
      substitutePosition={myRequest?.substitutePosition}
      leaveSubstitutes={
        myRequest?.leaveViolations.length === 0 ? { eventId, onChange, onLeft } : undefined
      }
    />
  )
}
