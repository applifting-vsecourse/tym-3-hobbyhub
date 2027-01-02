import { useRef } from "react"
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

import type { ApplicationAction } from "@/features/event/lib/myEvents"

/** Translation keys of the menu items; a renamed key fails the type-check. */
const ACTION_LABELS = {
  withdraw: "participationRequests.pending.withdraw",
  cancel: "participationRequests.approved.cancel",
} as const satisfies Record<ApplicationAction, ParseKeys>

/**
 * The row's menu with the one way out of an application before the event starts.
 *
 * The dialog of the action opens only once the menu has closed and handed focus
 * back to its button: opened from `onSelect`, the closing menu and the opening
 * dialog fight over focus and the body's `pointer-events`, which can leave the
 * page unclickable. Non-modal, the menu does not lock the page at all, so
 * nothing is left to restore.
 */
export function ApplicationMenu({
  title,
  action,
  onAction,
}: {
  /** Of the event, for the menu's name. */
  title: string
  action: ApplicationAction
  onAction: () => void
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
          aria-label={t("myEvents.actions.label", { title })}
        >
          <Ellipsis className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={() => {
          // Runs once the menu is gone, as focus goes back to its button, so
          // the dialog returns focus to the button when it closes.
          if (!isChosenRef.current) return
          isChosenRef.current = false
          onAction()
        }}
      >
        <DropdownMenuItem
          onSelect={() => {
            isChosenRef.current = true
          }}
        >
          {t(ACTION_LABELS[action])}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
