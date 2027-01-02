import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { StatusBadge, type Status } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { joinLabelKey, joinsAsSubstitute } from "@/routes/events/-detail/joinLabel"

import type { useSession } from "@/features/auth/hooks/useSession"
import { eventDetailQueryOptions } from "@/features/event/api/eventDetailQueryOptions"
import { eventKeys } from "@/features/event/api/eventKeys"
import type { EventListItem } from "@/features/event/api/eventSchemas"
import { SuggestedEventRow } from "@/features/event/components/SuggestedEventRow"
import { eventClock, eventDate, eventPlaceAndLevel } from "@/features/event/lib/eventLabels"
import { myRequestQueryOptions } from "@/features/participation-request/api/myRequestQueryOptions"
import {
  ParticipationRequestSheet,
  type RequestSheetStep,
} from "@/features/participation-request/components/ParticipationRequestSheet"
import { ownSeatView, type OwnSeatView } from "@/features/participation-request/lib/joinPanel"

/** Where the person stands, said in place of the button once they asked. */
const STATUS_OF_VIEW: Partial<Record<OwnSeatView, Status>> = {
  pending: "pending",
  approved: "approved",
  substitute: "substitute",
  rejected: "rejected",
}

type JoinableEventProps = {
  event: EventListItem
  user: NonNullable<ReturnType<typeof useSession>["user"]>
  activityLabel: (activity: EventListItem["activity"]) => string
  now: Date
}

/**
 * An event of the ending with the same way to a seat as its detail has: the
 * button asks the organizer, or takes the seat at once where they approve
 * nobody. When that cannot be told, the row stays without the button and still
 * leads to the detail.
 */
export function JoinableEvent({ event, user, activityLabel, now }: JoinableEventProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const detail = useQuery(eventDetailQueryOptions(event.id, user.id))
  const myRequest = useQuery(myRequestQueryOptions(event.id, user.id))
  const [step, setStep] = useState<RequestSheetStep | null>(null)

  const willBeSubstitute = joinsAsSubstitute(detail.data, myRequest.data, now)
  const view = myRequest.data ? ownSeatView(myRequest.data) : null
  const status = view ? STATUS_OF_VIEW[view] : undefined

  const action = () => {
    if (detail.isPending || myRequest.isPending) {
      return <Skeleton className="h-11 w-36 md:h-9" />
    }
    if (status) return <StatusBadge status={status} />
    if (!detail.data || !myRequest.data || myRequest.data.violations.length > 0) return null
    const label = t(joinLabelKey(detail.data, willBeSubstitute))
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="bg-background max-md:h-11"
        // Three of the same button on one page: the name says which event.
        aria-label={t("onboarding.end.joinEvent", { action: label, title: event.title })}
        onClick={() => setStep("form")}
      >
        {label}
      </Button>
    )
  }

  return (
    <>
      <SuggestedEventRow
        // A seat taken here shows in the row at once.
        event={{ ...event, takenCount: detail.data?.takenCount ?? event.takenCount }}
        activityLabel={activityLabel}
        now={now}
        action={action()}
      />
      {detail.data && myRequest.data ? (
        <ParticipationRequestSheet
          eventId={event.id}
          event={{
            title: detail.data.title,
            day: eventDate(t, detail.data.startAt, now, i18n.language),
            time: eventClock(t, detail.data.startAt, now, i18n.language),
            place: eventPlaceAndLevel(t, detail.data),
            taken: detail.data.takenCount,
            min: detail.data.minParticipants,
            max: detail.data.maxParticipants,
          }}
          applicant={myRequest.data.applicant}
          approvalMode={detail.data.approvalMode}
          willBeSubstitute={willBeSubstitute}
          step={step}
          onStepChange={setStep}
          onChange={() =>
            Promise.all([
              queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
              queryClient.invalidateQueries({ queryKey: eventKeys.lists() }),
            ])
          }
        />
      ) : null}
    </>
  )
}
