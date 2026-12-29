import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { PremiumAvatar } from "@/components/hobbyhub/premium/PremiumAvatar"
import { ActivityAvatar } from "@/components/hobbyhub/profile/ActivityAvatar"

import type { GroupMemberListItem } from "@/features/group/api/membershipRequestSchemas"
import { memberAvatar } from "@/features/group/lib/memberAvatar"

// The wireframe shows seven faces, then "+7".
const SHOWN_MEMBERS = 7

type GroupMembersPreviewProps = {
  groupId: string
  members: GroupMemberListItem[]
}

/**
 * Členové (N) on the group page, for its members: a row of faces that
 * leads to the member list (member management for its admins). Everyone else sees only the count.
 */
export function GroupMembersPreview({ groupId, members }: GroupMembersPreviewProps) {
  const { t } = useTranslation()
  const shown = members.slice(0, SHOWN_MEMBERS)
  const rest = members.length - shown.length

  return (
    <section
      aria-labelledby="group-members-heading"
      className="border-t border-border pt-4"
    >
      {/* The heading and the faces are one link: either looks like the way in. */}
      <Link
        to="/groups/$groupId/members"
        params={{ groupId }}
        aria-label={t("groups.manage.membersLink")}
        className="group flex w-fit flex-col gap-3 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <h2
          id="group-members-heading"
          className="typo-label-lg text-muted-foreground underline-offset-4 group-hover:text-foreground group-hover:underline"
        >
          {t("groups.manage.membersTitle", { count: members.length })}
        </h2>
        <span className="flex flex-wrap items-center gap-2">
          {shown.map((member) => (
            <PremiumAvatar
              key={member.userId}
              isPremium={member.isPremium ?? false}
              size="sm"
            >
              <ActivityAvatar
                avatar={memberAvatar(member.userId)}
                size="md"
              />
            </PremiumAvatar>
          ))}
          {rest > 0 ? (
            <span className="typo-label text-muted-foreground">
              {t("groups.manage.membersMore", { count: rest })}
            </span>
          ) : null}
        </span>
      </Link>
    </section>
  )
}
