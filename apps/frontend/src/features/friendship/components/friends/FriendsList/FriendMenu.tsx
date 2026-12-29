import { useRef, useState } from "react"
import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { RemoveFriendSheet } from "@/features/friendship/components/RemoveFriendSheet"

/**
 * What is rarely needed on a friend's row: "Odebrat z přátel", which asks
 * first.
 *
 * The sheet opens only once the menu has closed and handed focus back to its
 * button: opened from `onSelect`, the two fight over focus.
 */
export function FriendMenu({ friendId, friendName }: { friendId: string; friendName: string }) {
  const { t } = useTranslation()
  const [isRemoveOpen, setIsRemoveOpen] = useState(false)
  const isRemoveChosenRef = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={buttonRef}
            type="button"
            variant="ghost"
            size="icon"
            // Above the link stretched over the card.
            className="relative md:size-9"
            aria-label={t("friends.list.actionsLabel", { name: friendName })}
          >
            <Ellipsis
              aria-hidden
              className="size-5"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={() => {
            if (!isRemoveChosenRef.current) return
            isRemoveChosenRef.current = false
            setIsRemoveOpen(true)
          }}
        >
          <DropdownMenuItem
            className="max-md:min-h-11"
            onSelect={() => {
              isRemoveChosenRef.current = true
            }}
          >
            {t("friends.remove.button")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RemoveFriendSheet
        friendId={friendId}
        friendName={friendName}
        isOpen={isRemoveOpen}
        onOpenChange={setIsRemoveOpen}
        returnFocusRef={buttonRef}
      />
    </>
  )
}
