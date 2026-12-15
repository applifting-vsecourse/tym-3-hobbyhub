import { Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

type GroupAdminPanelProps = {
  groupId: string
  /** Waiting requests; undefined while loading. */
  pendingCount: number | undefined
  /** #304: an active group publishes events; a cancelled one does not. */
  canPublishEvent?: boolean
}

/**
 * What only the group's admins see on its page (F-07.3): the way to the
 * requests, and #304 to a new event of the group.
 */
export function GroupAdminPanel({
  groupId,
  pendingCount,
  canPublishEvent = false,
}: GroupAdminPanelProps) {
  const { t } = useTranslation()

  return (
    <section
      aria-labelledby="group-admin-heading"
      className="flex flex-col gap-3 border-t border-border pt-4 lg:rounded-lg lg:border-t-0 lg:bg-muted lg:p-4"
    >
      <h2
        id="group-admin-heading"
        className="typo-label-lg text-muted-foreground"
      >
        {t("groups.manage.adminTitle")}
      </h2>
      {canPublishEvent ? (
        <Button
          asChild
          variant="outline"
        >
          <Link
            to="/events/new"
            search={{ groupId }}
          >
            <Plus aria-hidden />
            {t("groups.manage.newEventLink")}
          </Link>
        </Button>
      ) : null}
      <Button
        asChild
        variant="outline"
      >
        <Link
          to="/groups/$groupId/edit"
          params={{ groupId }}
        >
          {t("groups.manage.editLink")}
        </Link>
      </Button>
      <Button
        asChild
        variant="outline"
      >
        <Link
          to="/groups/$groupId/members"
          params={{ groupId }}
          search={{ tab: "requests" }}
        >
          {t("groups.manage.requestsLink", { count: pendingCount ?? 0 })}
        </Link>
      </Button>
    </section>
  )
}
