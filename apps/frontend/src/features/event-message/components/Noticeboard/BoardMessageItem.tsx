import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { Badge } from "@/components/ui/badge"
import { relativeTime } from "@/lib/relativeTime"

import type { BoardMessage } from "@/features/event-message/api/boardSchemas"
import { DeleteMessageSheet } from "@/features/event-message/components/Noticeboard/DeleteMessageSheet"
import { EditMessageSheet } from "@/features/event-message/components/Noticeboard/EditMessageSheet"
import { MessageMenu } from "@/features/event-message/components/Noticeboard/MessageMenu"
import { PollView } from "@/features/event-message/components/Noticeboard/PollView"
import { ReactionBar } from "@/features/event-message/components/Noticeboard/ReactionBar"

type BoardMessageItemProps = {
  eventId: string
  message: BoardMessage
  /** Whether reactions and votes are taken now. */
  isOpen: boolean
}

export function BoardMessageItem({ eventId, message, isOpen }: BoardMessageItemProps) {
  const { t, i18n } = useTranslation()
  const [sheet, setSheet] = useState<"edit" | "delete" | null>(null)
  const name = message.sender?.name ?? t("eventMessage.board.deletedSender")
  const when = relativeTime(
    message.createdAt,
    new Date(),
    i18n.language,
    t("eventMessage.board.justNow"),
  )
  const role = message.sender
    ? t(
        message.sender.isMainOrganizer
          ? "eventMessage.board.organizer"
          : "eventMessage.board.coOrganizer",
      )
    : null

  return (
    <li className="flex flex-col gap-2 border-t border-border py-4">
      <div className="flex items-center gap-3">
        <PersonAvatar
          name={name}
          photo={message.sender?.image ?? null}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="typo-label-lg break-words text-foreground">{name}</p>
          <p className="typo-small text-muted-foreground">
            {[role, when].filter(Boolean).join(" · ")}
            {message.editedAt ? ` ${t("eventMessage.board.edited")}` : null}
          </p>
        </div>
        {message.canDelete || message.canEdit ? (
          <MessageMenu
            onEdit={message.canEdit ? () => setSheet("edit") : undefined}
            onDelete={message.canDelete ? () => setSheet("delete") : undefined}
          />
        ) : null}
      </div>
      {message.isForPicked ? (
        <Badge
          variant="secondary"
          className="self-start"
        >
          {t("eventMessage.audience.PICKED")}
        </Badge>
      ) : null}
      <p className="typo-body break-words whitespace-pre-line text-foreground">{message.body}</p>
      {message.poll ? (
        <PollView
          eventId={eventId}
          messageId={message.id}
          poll={message.poll}
          isOpen={isOpen}
        />
      ) : null}
      <ReactionBar
        eventId={eventId}
        messageId={message.id}
        reactions={message.reactions}
        isOpen={isOpen}
      />
      {sheet === "edit" ? (
        <EditMessageSheet
          eventId={eventId}
          message={message}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "delete" ? (
        <DeleteMessageSheet
          eventId={eventId}
          messageId={message.id}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </li>
  )
}
