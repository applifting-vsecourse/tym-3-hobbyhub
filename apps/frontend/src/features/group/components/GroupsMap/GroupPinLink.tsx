import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { GroupPin } from "@/components/hobbyhub/map/GroupPin"

import type { LocatedGroup } from "@/features/group/lib/clusterGroups"

/** A group's pin opens the group. */
export function GroupPinLink({ group }: { group: LocatedGroup }) {
  const { t } = useTranslation()
  return (
    <Link
      to="/groups/$groupId"
      params={{ groupId: group.id }}
      aria-label={t("groups.map.pin", { name: group.name, count: group.memberCount })}
      className="block rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <GroupPin count={group.memberCount} />
    </Link>
  )
}
