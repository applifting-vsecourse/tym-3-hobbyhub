import { useState, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import type { CancelEventInput, EventDetail } from "@/features/event/api/eventSchemas"
import { CancelEventDialog } from "@/features/event/components/actions/CancelEventDialog"
import { useCancellationReasons } from "@/features/event/hooks/useCancellationReasons"
import { useCancelEvent } from "@/features/event/hooks/useUpdateEvent"
import type { OrganizerActionsAccess } from "@/features/event/lib/organizerActions"

type OrganizerActionsProps = {
  readonly event: Pick<EventDetail, "id">
  /** Who may do what (ADR-0005, #239): see `organizerActionsOf`. */
  readonly access: Pick<OrganizerActionsAccess, "canEdit" | "canCancel">
  /** On the dark roster surface of the detail (#224) the outlines turn light. */
  readonly surface?: "default" | "dark"
  /** #300: "Propagovat akci", on a row of its own; the page decides who gets it. */
  readonly promoteAction?: ReactNode
  /** #298: "Topovat", on a row of its own like promoting; the page decides who gets it. */
  readonly topAction?: ReactNode
}

/** Edit and cancel of an event that has not started; the page decides who gets which. */
export function OrganizerActions({
  event,
  access: { canEdit, canCancel },
  surface = "default",
  promoteAction,
  topAction,
}: OrganizerActionsProps) {
  const { t } = useTranslation()
  const [isCancelOpen, setIsCancelOpen] = useState(false)
  const reasonsQuery = useCancellationReasons(isCancelOpen)
  const cancelEvent = useCancelEvent(event.id)

  const handleCancel = async (values: CancelEventInput) => {
    await cancelEvent.mutateAsync(values)
    setIsCancelOpen(false)
    toast.success(t("events.cancel.done"))
  }

  const onSurface =
    surface === "dark"
      ? "flex-1 border-signal-soft/40 text-signal-foreground hover:bg-signal-soft/15 hover:text-signal-foreground"
      : undefined

  return (
    <div className="flex flex-wrap gap-2">
      {canEdit ? (
        <Button
          asChild
          variant="outline"
          className={onSurface}
        >
          <Link
            to="/events/$eventId/edit"
            params={{ eventId: event.id }}
          >
            {t("events.manage.edit")}
          </Link>
        </Button>
      ) : null}
      {canCancel ? (
        <Button
          type="button"
          variant="outline"
          className={onSurface}
          onClick={() => {
            cancelEvent.reset()
            setIsCancelOpen(true)
          }}
        >
          {t("events.manage.cancel")}
        </Button>
      ) : null}
      {promoteAction}
      {topAction}
      <CancelEventDialog
        isOpen={isCancelOpen}
        onOpenChange={setIsCancelOpen}
        reasons={reasonsQuery.data ?? []}
        isReasonsLoading={reasonsQuery.isPending}
        isReasonsError={reasonsQuery.isError}
        onRetryReasons={() => void reasonsQuery.refetch()}
        isSubmitting={cancelEvent.isPending}
        errorMessage={cancelEvent.isError ? t("events.cancel.failed") : null}
        onSubmit={handleCancel}
      />
    </div>
  )
}
