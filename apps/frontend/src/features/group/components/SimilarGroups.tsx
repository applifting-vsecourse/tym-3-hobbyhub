import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { similarGroupsQueryOptions } from "@/features/group/api/similarGroupsQueryOptions"
import { GroupCard, type ActivityLabel } from "@/features/group/components/GroupCard"

type SimilarGroupsProps = {
  groupId: string
  /** Who is signed in, or null: the answer depends on it. */
  viewerId: string | null
  activityLabel: ActivityLabel
}

/**
 * Groups like the one in the detail, under it (#305). Quiet while loading,
 * when it fails and when there are none: the page is complete without it.
 */
export function SimilarGroups({ groupId, viewerId, activityLabel }: SimilarGroupsProps) {
  const { t } = useTranslation()
  const { data: groups } = useQuery(similarGroupsQueryOptions(groupId, viewerId))

  if (!groups || groups.length === 0) return null

  return (
    <section
      aria-labelledby="similar-groups-heading"
      className="mt-12 flex flex-col gap-4"
    >
      <h2
        id="similar-groups-heading"
        className="typo-h3 text-foreground"
      >
        {t("groups.detail.similar.title")}
      </h2>
      <ul className="flex flex-col">
        {groups.map((group) => (
          <li key={group.id}>
            <GroupCard
              group={group}
              activityLabel={activityLabel}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
