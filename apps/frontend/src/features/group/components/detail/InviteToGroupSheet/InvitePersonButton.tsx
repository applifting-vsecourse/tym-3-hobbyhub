import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"

type InvitePersonButtonProps = {
  name: string
  /** Invited while the sheet is open: the card says so instead. */
  isInvited: boolean
  /** This person's invitation is on its way to the server. */
  isSending: boolean
  isDisabled: boolean
  onInvite: () => void
}

/** "Pozvat" beside a person found in the search (#296). */
export function InvitePersonButton({
  name,
  isInvited,
  isSending,
  isDisabled,
  onInvite,
}: InvitePersonButtonProps) {
  const { t } = useTranslation()

  if (isInvited) {
    return <StatusBadge status="approved">{t("groups.invitation.invite.invited")}</StatusBadge>
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="relative max-md:h-11"
      aria-label={t("groups.invitation.invite.inviteLabel", { name })}
      disabled={isDisabled}
      onClick={onInvite}
    >
      {isSending ? (
        <Loader2
          aria-hidden
          className="animate-spin"
        />
      ) : null}
      {t("groups.invitation.invite.invite")}
    </Button>
  )
}
