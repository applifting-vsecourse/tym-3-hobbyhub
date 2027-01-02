import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { SavedEvent } from "@/features/event/api/myEventsSchemas"

/**
 * The row of an event still ahead may switch the watching for a free
 * seat: off while it is on, on while the server says it may be (full, and
 * nothing else keeps the person from asking to join).
 */
function watchActionOf(event: SavedEvent, now: Date): "watch" | "unwatch" | null {
  if (event.startAt <= now) return null
  if (event.watchesFreeSpot) return "unwatch"
  return event.canWatchFreeSpot ? "watch" : null
}

/**
 * What a saved event's row offers: taking it off the list, and
 * switching the watching for a free seat while the event is ahead.
 */
export function SavedEventMenu({
  event,
  now,
  onRemove,
  onToggleWatch,
}: {
  event: SavedEvent
  now: Date
  onRemove: (event: SavedEvent) => void
  onToggleWatch: (event: SavedEvent, shouldWatch: boolean) => void
}) {
  const { t } = useTranslation()
  const watchAction = watchActionOf(event, now)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={t("myEvents.saved.actionsLabel", { title: event.title })}
        >
          <Ellipsis className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {watchAction ? (
          <DropdownMenuItem onSelect={() => onToggleWatch(event, watchAction === "watch")}>
            {t(watchAction === "watch" ? "myEvents.saved.watch" : "myEvents.saved.unwatch")}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={() => onRemove(event)}>
          {t("myEvents.saved.remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
