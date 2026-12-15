import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"

import {
  useReactivateAdministrator,
  useResendInvitation,
} from "@/features/admin/api/administratorMutations"
import type { Administrator } from "@/features/admin/api/adminSchemas"
import { useAdminSession } from "@/features/admin/hooks/useAdminSession"

type AdministratorActionsProps = {
  administrator: Administrator
  isLastActive: boolean
  /** Both ask for a confirmation first, in a sheet the page opens. */
  onDeactivate: () => void
  onResetMfa: () => void
}

/** What can be done with one administrator, or why removing them is not offered. */
export function AdministratorActions({
  administrator,
  isLastActive,
  onDeactivate,
  onResetMfa,
}: AdministratorActionsProps) {
  const { t } = useTranslation()
  const { administrator: me } = useAdminSession()
  const resend = useResendInvitation()
  const reactivate = useReactivateAdministrator()
  const isMe = administrator.id === me?.id

  if (administrator.status === "DEACTIVATED") {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-11 md:h-9"
        disabled={reactivate.isPending}
        onClick={() =>
          reactivate.mutate(administrator.id, {
            onSuccess: () => toast.success(t("admin.administrators.reactivated", administrator)),
            onError: () => toast.error(t("admin.administrators.actionFailed")),
          })
        }
      >
        {t("admin.administrators.reactivate")}
      </Button>
    )
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      {administrator.status === "INVITED" ? (
        <Button
          variant="outline"
          size="sm"
          className="h-11 md:h-9"
          disabled={resend.isPending}
          onClick={() =>
            resend.mutate(administrator.id, {
              onSuccess: () => toast.success(t("admin.administrators.resent", administrator)),
              onError: () => toast.error(t("admin.administrators.actionFailed")),
            })
          }
        >
          {t("admin.administrators.resend")}
        </Button>
      ) : null}
      {/* ADR-0046: a colleague's lost second factor; never one's own. */}
      {administrator.mfaEnabled && !isMe ? (
        <Button
          variant="outline"
          size="sm"
          className="h-11 md:h-9"
          onClick={onResetMfa}
        >
          {t("admin.mfa.reset.action")}
        </Button>
      ) : null}
      {isMe || isLastActive ? (
        <span className="typo-small text-muted-foreground">
          {isMe ? t("admin.administrators.thatIsYou") : t("admin.administrators.lastActive")}
        </span>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="h-11 md:h-9"
          onClick={onDeactivate}
        >
          {administrator.status === "INVITED"
            ? t("admin.administrators.cancelInvitation")
            : t("admin.administrators.deactivate")}
        </Button>
      )}
    </span>
  )
}
