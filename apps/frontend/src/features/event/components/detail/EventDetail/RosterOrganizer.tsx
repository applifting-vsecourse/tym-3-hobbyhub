import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Trans, useTranslation } from "react-i18next"

import { PremiumMedal } from "@/components/hobbyhub/premium/PremiumBadge"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"

type RosterOrganizerProps = {
  readonly event: EventDetailData
  readonly isOrganizerLinked: boolean
  readonly isHidden: boolean
  readonly organizerActions?: ReactNode
  readonly inviteLink?: ReactNode
}

/**
 * Who runs it, with the organizer's own tools next to the way to the
 * requests above: everything about the people in one place (#224).
 */
export function RosterOrganizer({
  event,
  isOrganizerLinked,
  isHidden,
  organizerActions,
  inviteLink,
}: RosterOrganizerProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-3 border-t border-signal-soft/30 pt-4">
      <p className="typo-small text-signal-soft">
        <Trans
          t={t}
          i18nKey="events.detail.organizer"
          values={{ name: event.organizerName }}
          components={{
            profile: isOrganizerLinked ? (
              <Link
                to="/profile/$userId"
                params={{ userId: event.organizerId }}
                className="text-signal-foreground underline underline-offset-4"
              />
            ) : (
              <span className="text-signal-foreground" />
            ),
          }}
        />
        {/* #303, ADR-0041: no avatar here, so the medal of the badge alone. */}
        {event.isOrganizerPremium ? (
          <>
            {" "}
            <PremiumMedal
              size="sm"
              surface="dark"
              className="align-middle"
            />
          </>
        ) : null}
      </p>
      {event.group ? (
        <p className="typo-small text-signal-soft">
          {t("events.detail.organizedByGroup")}{" "}
          <Link
            to="/groups/$groupId"
            params={{ groupId: event.group.id }}
            className="font-medium text-signal-foreground underline underline-offset-4"
          >
            {event.group.name}
          </Link>
        </p>
      ) : null}
      {organizerActions}
      {isHidden ? null : inviteLink}
    </div>
  )
}
