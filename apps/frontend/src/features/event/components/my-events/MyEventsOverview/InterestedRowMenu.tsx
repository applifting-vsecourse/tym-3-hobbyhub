import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { InterestedEvent } from "@/features/event/api/myEventsSchemas"

/**
 * #232: the row of an event still ahead may switch the watching for a free
 * seat: off while it is on, on while the server says it may be (full, and
 * nothing else keeps the person from asking to join).
 */
export function watchActionOf(event: InterestedEvent, now: Date): "watch" | "unwatch" | null {
  if (event.state !== "UPCOMING" || event.startAt <= now) return null
  if (event.watchesFreeSpot) return "unwatch"
  return event.canWatchFreeSpot ? "watch" : null
}

/**
 * #231: what a saved event's row offers: taking it off the list, and #232
 * switching the watching for a free seat while the event is ahead.
 */
export function InterestedRowMenu({
  event,
  now,
  onRemove,
  onToggleWatch,
}: {
  event: InterestedEvent
  now: Date
  onRemove: (event: InterestedEvent) => void
  onToggleWatch?: (event: InterestedEvent, shouldWatch: boolean) => void
}) {
  const { t } = useTranslation()
  const watchAction = onToggleWatch ? watchActionOf(event, now) : null

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={t("myEvents.interested.actionsLabel", { title: event.title })}
        >
          <Ellipsis className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {watchAction ? (
          <DropdownMenuItem onSelect={() => onToggleWatch?.(event, watchAction === "watch")}>
            {t(
              watchAction === "watch" ? "myEvents.interested.watch" : "myEvents.interested.unwatch",
            )}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={() => onRemove(event)}>
          {t("myEvents.interested.remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
