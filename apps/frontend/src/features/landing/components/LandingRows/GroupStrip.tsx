import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { GroupRow } from "@/components/hobbyhub/cards/GroupRow"

import type { LandingGroup } from "@/features/landing/api/landingSchemas"
import type { ActivityLabel } from "@/features/landing/components/LandingRows/activityLabel"

/** The groups of a row, as the group list shows them: rows, three across on a large screen. */
export function GroupStrip({
  groups,
  activityLabel,
}: {
  groups: LandingGroup[]
  activityLabel: ActivityLabel
}) {
  const { t } = useTranslation()
  return (
    <ul className="grid md:grid-cols-2 md:gap-x-8 xl:grid-cols-3">
      {groups.map((group) => (
        <li key={group.id}>
          <Link
            to="/groups/$groupId"
            params={{ groupId: group.id }}
            className="-mx-3 block rounded-lg px-3 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <GroupRow
              title={group.name}
              subtitle={[
                group.locationName,
                activityLabel(group.activity),
                t("groups.detail.members", { count: group.memberCount }),
              ]
                .filter(Boolean)
                .join(" · ")}
              activity={group.activity.icon}
              schedule={group.usualSchedule}
              badge={
                group.recentMemberCount
                  ? t("landing.rows.trendingGroups.recent", { count: group.recentMemberCount })
                  : undefined
              }
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}
