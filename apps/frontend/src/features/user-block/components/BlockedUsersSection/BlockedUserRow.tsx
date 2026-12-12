import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { PersonAvatar } from "@/components/hobbyhub/profile/PersonAvatar"
import { Button } from "@/components/ui/button"

import type { BlockedUser } from "@/features/user-block/api/userBlockSchemas"
import { useUnblockUser } from "@/features/user-block/hooks/useUserBlockMutations"

export function BlockedUserRow({ user }: { user: BlockedUser }) {
  const { t, i18n } = useTranslation()
  const unblock = useUnblockUser()
  const blockedAt = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium" }).format(
    user.blockedAt,
  )

  return (
    <li className="flex items-center gap-3 py-3">
      <PersonAvatar
        name={user.name}
        photo={user.image}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link
          to="/profile/$userId"
          params={{ userId: user.id }}
          className="truncate typo-label-lg text-foreground underline-offset-4 hover:underline"
        >
          {user.name}
        </Link>
        <span className="typo-small text-muted-foreground">
          {t("userBlocks.settings.blockedAt", { date: blockedAt })}
        </span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="max-md:h-11"
        disabled={unblock.isPending}
        aria-label={t("userBlocks.settings.unblockLabel", { name: user.name })}
        onClick={() =>
          unblock.mutate(user.id, {
            onSuccess: () => toast.success(t("userBlocks.unblocked", { name: user.name })),
            onError: () => toast.error(t("userBlocks.unblockFailed")),
          })
        }
      >
        {unblock.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
        {t("userBlocks.unblock")}
      </Button>
    </li>
  )
}
