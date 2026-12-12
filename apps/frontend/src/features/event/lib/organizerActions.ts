import type { EventDetail } from "@/features/event/api/eventSchemas"

export type OrganizerActionsAccess = {
  /** Whether the detail shows the organizer's tools at all. */
  readonly isShown: boolean
  readonly canEdit: boolean
  readonly canCancel: boolean
}

/**
 * F-05.10, ADR-0005: until the start, any of the organizers edits a published
 * event and only the main organizer cancels it. A hidden one is not edited,
 * only cancelled (#239). The server decides again.
 */
export function organizerActionsOf({
  event,
  isMainOrganizer,
  isOrganizer,
  now = new Date(),
}: {
  readonly event: Pick<EventDetail, "status" | "startAt" | "hiddenReason"> | undefined
  readonly isMainOrganizer: boolean
  /** Any of the organizers, the main one or a co-organizer, as the server says. */
  readonly isOrganizer: boolean
  readonly now?: Date
}): OrganizerActionsAccess {
  const isRunnable = event?.status === "PUBLISHED" && event.startAt > now
  const canEdit = isRunnable && (isMainOrganizer || isOrganizer) && event.hiddenReason == null
  const canCancel = isRunnable && isMainOrganizer
  return { isShown: canEdit || canCancel, canEdit, canCancel }
}
