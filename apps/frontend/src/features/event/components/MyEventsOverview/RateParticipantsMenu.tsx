import { Link } from "@tanstack/react-router"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { EventListItem } from "@/features/event/api/eventSchemas"

/**
 * #235: the menu of an event the person organized, while they may still rate
 * its participants. The rating is a page, so its item is a link.
 */
export function RateParticipantsMenu({ event }: { event: EventListItem }) {
  const { t } = useTranslation()

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={t("myEvents.actions.hostedLabel", { title: event.title })}
        >
          <Ellipsis className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link
            to="/events/$eventId/ratings"
            params={{ eventId: event.id }}
          >
            {t("myEvents.rateParticipants")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
