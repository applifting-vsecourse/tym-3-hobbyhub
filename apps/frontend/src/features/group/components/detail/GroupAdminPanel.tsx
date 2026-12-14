import { useState, type ComponentProps } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { InviteToGroupSheet } from "@/features/group/components/detail/InviteToGroupSheet"

type GroupAdminPanelProps = {
  groupId: string
  /** Waiting requests; undefined while loading. */
  pendingCount: number | undefined
  /**
   * The people search of the invitation sheet (#296), brought by the page
   * from its own feature; left out for a cancelled group, which invites no one.
   */
  peopleSearch?: ComponentProps<typeof InviteToGroupSheet>["peopleSearch"]
}

/**
 * What only the group's admins see on its page (F-07.3): the way to the
 * requests, and the invitation of a person (#296).
 */
export function GroupAdminPanel({ groupId, pendingCount, peopleSearch }: GroupAdminPanelProps) {
  const { t } = useTranslation()
  const [isInviteOpen, setIsInviteOpen] = useState(false)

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
      {peopleSearch ? (
        <>
          <Button
            variant="outline"
            onClick={() => setIsInviteOpen(true)}
          >
            {t("groups.invitation.invite.open")}
          </Button>
          <InviteToGroupSheet
            groupId={groupId}
            isOpen={isInviteOpen}
            onOpenChange={setIsInviteOpen}
            peopleSearch={peopleSearch}
          />
        </>
      ) : null}
    </section>
  )
}
