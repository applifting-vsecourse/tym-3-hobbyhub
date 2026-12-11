import { useRef } from "react"
import { Link } from "@tanstack/react-router"
import type { ParseKeys } from "i18next"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { MyApplication } from "@/features/event/api/myEventsSchemas"
import type { ApplicationAction } from "@/features/event/components/MyEventsOverview/applicationAction"

/** Translation keys of the menu items; a renamed key fails the type-check. */
const ACTION_LABELS = {
  withdraw: "participationRequests.pending.withdraw",
  cancel: "participationRequests.approved.cancel",
} as const satisfies Record<ApplicationAction, ParseKeys>

/**
 * The row's menu with the one thing the row offers: its way out before the
 * event starts (#171), or the rating of the organizer once it is over (#234).
 * Never both: the first ends where the second begins.
 *
 * The dialog of an action opens only once the menu has closed and handed focus
 * back to its button: opened from `onSelect`, the closing menu and the opening
 * dialog fight over focus and the body's `pointer-events`, which can leave the
 * page unclickable. Non-modal, the menu does not lock the page at all, so
 * nothing is left to restore. The rating is a page, so its item is a link.
 */
export function ApplicationActionMenu({
  application,
  action,
  onAction,
}: {
  application: MyApplication
  action: ApplicationAction | null
  onAction?: (action: ApplicationAction, application: MyApplication) => void
}) {
  const { t } = useTranslation()
  const isChosenRef = useRef(false)

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={t("myEvents.actions.label", { title: application.event.title })}
        >
          <Ellipsis className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={() => {
          // Runs once the menu is gone, as focus goes back to its button, so
          // the dialog returns focus to the button when it closes.
          if (!isChosenRef.current || !action) return
          isChosenRef.current = false
          onAction?.(action, application)
        }}
      >
        {action ? (
          <DropdownMenuItem
            onSelect={() => {
              isChosenRef.current = true
            }}
          >
            {t(ACTION_LABELS[action])}
          </DropdownMenuItem>
        ) : null}
        {application.canRateOrganizer ? (
          <DropdownMenuItem asChild>
            <Link
              to="/events/$eventId/ratings"
              params={{ eventId: application.event.id }}
            >
              {t("myEvents.rate")}
            </Link>
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
