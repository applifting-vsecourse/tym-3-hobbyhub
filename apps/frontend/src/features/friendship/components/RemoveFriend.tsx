import { useState } from "react"
import { UserMinus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { RemoveFriendSheet } from "@/features/friendship/components/RemoveFriendSheet"

type RemoveFriendProps = {
  friendId: string
  friendName: string
  /**
   * `button`: the outlined button under the badge on the profile; `icon`: the
   * small one on a card in the search.
   */
  variant?: "button" | "icon"
}

/**
 * "Odebrat z přátel" on the profile and in the search. It asks first. In the
 * friends list the same question hides in the row's menu (`FriendMenu`).
 */
export function RemoveFriend({ friendId, friendName, variant = "button" }: RemoveFriendProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      {variant === "icon" ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="relative size-11 shrink-0 md:size-9"
          aria-label={t("friends.remove.buttonLabel", { name: friendName })}
          title={t("friends.remove.button")}
          onClick={() => setIsOpen(true)}
        >
          <UserMinus aria-hidden />
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="w-full md:w-fit"
          onClick={() => setIsOpen(true)}
        >
          <UserMinus aria-hidden />
          {t("friends.remove.button")}
        </Button>
      )}
      <RemoveFriendSheet
        friendId={friendId}
        friendName={friendName}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  )
}
