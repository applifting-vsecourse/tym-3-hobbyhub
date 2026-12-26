import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Noticeboard } from "@/features/event-message/components/Noticeboard"
import type { OwnSeatView } from "@/features/participation-request/lib/joinPanel"

type EventNoticeboardProps = {
  eventId: string
  userId: string
  ownView: OwnSeatView | null
  isHidden: boolean
}

/**
 * Who gets the noticeboard on the detail: the organizers and the people with
 * a seat; someone waiting is told when they will.
 */
export function EventNoticeboard({ eventId, userId, ownView, isHidden }: EventNoticeboardProps) {
  const { t } = useTranslation()
  const headingId = useId()

  if (ownView === "organizer" || (ownView === "approved" && !isHidden)) {
    return (
      <Noticeboard
        eventId={eventId}
        userId={userId}
        isOrganizer={ownView === "organizer"}
      />
    )
  }
  if (ownView !== "pending" || isHidden) return null
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-border pt-6"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("eventMessage.board.title")}
      </h2>
      <p className="typo-small text-muted-foreground">{t("eventMessage.board.pending")}</p>
    </section>
  )
}
