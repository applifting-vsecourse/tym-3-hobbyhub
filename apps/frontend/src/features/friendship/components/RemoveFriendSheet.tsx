import type { RefObject } from "react"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ResponsiveSheet } from "@/components/hobbyhub/ResponsiveSheet"
import { Button } from "@/components/ui/button"

import { useRemoveFriend } from "@/features/friendship/hooks/useRemoveFriend"

type RemoveFriendSheetProps = {
  friendId: string
  friendName: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** The button that asked; the focus returns to it. */
  returnFocusRef?: RefObject<HTMLButtonElement | null>
}

/**
 * The question before "Odebrat z přátel", the same wherever it is asked from.
 * Not red: a new request undoes it (DESIGN.md keeps the destructive look for
 * what cannot be undone).
 */
export function RemoveFriendSheet({
  friendId,
  friendName,
  isOpen,
  onOpenChange,
  returnFocusRef,
}: RemoveFriendSheetProps) {
  const { t } = useTranslation()
  const remove = useRemoveFriend(friendId)

  const changeOpen = (willBeOpen: boolean) => {
    // The next opening starts without the error of this one.
    if (!willBeOpen) remove.reset()
    onOpenChange(willBeOpen)
  }

  return (
    <ResponsiveSheet
      isOpen={isOpen}
      onOpenChange={changeOpen}
      title={t("friends.remove.title")}
      hasCloseButton
      returnFocusRef={returnFocusRef}
      footer={
        <>
          <Button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate(undefined, { onSuccess: () => changeOpen(false) })}
          >
            {remove.isPending ? (
              <Loader2
                aria-hidden
                className="size-4 animate-spin"
              />
            ) : null}
            {t("friends.remove.confirm")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => changeOpen(false)}
          >
            {t("friends.remove.keep")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 pb-1">
        <p className="typo-body text-foreground">
          {t("friends.remove.text", { name: friendName })}
        </p>
        {remove.isError ? (
          <p
            role="alert"
            className="typo-small text-destructive"
          >
            {t("friends.remove.error")}
          </p>
        ) : null}
      </div>
    </ResponsiveSheet>
  )
}
