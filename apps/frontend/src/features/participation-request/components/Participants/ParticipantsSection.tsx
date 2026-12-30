import { useInfiniteQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { JoinRequestCard } from "@/components/hobbyhub/cards/JoinRequestCard"

import { participantsQueryOptions } from "@/features/participation-request/api/participantsQueryOptions"
import type { SeatStatus } from "@/features/participation-request/api/participationRequestSchemas"
import { PagedSection } from "@/features/participation-request/components/PagedSection"
import { AttendanceToggle } from "@/features/participation-request/components/Participants/AttendanceToggle"
import { SubstituteMoves } from "@/features/participation-request/components/Participants/SubstituteMoves"

type ParticipantsSectionProps = {
  eventId: string
  status: SeatStatus
  /** Seats outside the app, said under the people who come. */
  externalOccupied: number
  /** The event started and took place, so the organizer marks who came. */
  isAttendanceOpen?: boolean
  /** ADR-0051: the organizers order the substitutes until the event starts. */
  canMoveSubstitutes?: boolean
}

export function ParticipantsSection({
  eventId,
  status,
  externalOccupied,
  isAttendanceOpen = false,
  canMoveSubstitutes = false,
}: ParticipantsSectionProps) {
  const { t, i18n } = useTranslation()
  const query = useInfiniteQuery(participantsQueryOptions(eventId, status))
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" })
  const total = query.data?.pages[0]?.total ?? 0

  return (
    <PagedSection
      headingId={`participants-${status.toLowerCase()}-heading`}
      query={query}
      texts={{
        title: t(`participationRequests.manage.participants.${status}.title`),
        loading: t(`participationRequests.manage.participants.${status}.loading`),
        loadError: t(`participationRequests.manage.participants.${status}.loadError`),
        empty: t(`participationRequests.manage.participants.${status}.empty`),
        more: (count) => t(`participationRequests.manage.participants.${status}.more`, { count }),
      }}
      subtitle={
        externalOccupied > 0 ? (
          <p className="typo-small text-muted-foreground">
            {t("participationRequests.manage.participants.APPROVED.external", {
              count: externalOccupied,
            })}
          </p>
        ) : null
      }
      getKey={(participant) => participant.id}
      renderItem={(participant) => (
        <JoinRequestCard
          name={participant.person.name}
          profileUserId={participant.userId}
          photo={participant.person.image}
          isPremium={participant.isPremium ?? false}
          hasVerifiedEmail={participant.person.hasVerifiedEmail}
          bio={participant.person.bio}
          message={participant.message}
          actions={
            canMoveSubstitutes && participant.substitutePosition !== null ? (
              <SubstituteMoves
                eventId={eventId}
                participationId={participant.id}
                name={participant.person.name}
                position={participant.substitutePosition}
                total={total}
              />
            ) : undefined
          }
          note={[
            participant.substitutePosition === null
              ? null
              : t("participationRequests.manage.substitutes.position", {
                  position: participant.substitutePosition,
                }),
            t(`participationRequests.manage.participants.${status}.since`, {
              date: date.format(participant.changedAt),
            }),
            // Their new request waits on the requests tab.
            participant.asksAgain ? t("participationRequests.manage.participants.asksAgain") : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          {isAttendanceOpen && participant.status === "APPROVED" ? (
            <AttendanceToggle
              eventId={eventId}
              participationId={participant.id}
              name={participant.person.name}
              hasAttended={participant.attended ?? null}
            />
          ) : null}
        </JoinRequestCard>
      )}
    />
  )
}
