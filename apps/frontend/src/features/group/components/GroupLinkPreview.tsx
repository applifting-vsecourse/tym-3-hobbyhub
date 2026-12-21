import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { LinkPreviewCard } from "@/components/hobbyhub/cards/LinkPreviewCard"
import { Skeleton } from "@/components/ui/skeleton"

import { groupQueryOptions } from "@/features/group/api/groupQueryOptions"
import type { ActivityLabel } from "@/features/group/components/GroupCard"

type GroupLinkPreviewProps = {
  groupId: string
  /** The invite link of a private event the address carries, handed on. */
  invite?: string
  /** Shown when there is no preview: the link it stands for. */
  fallback?: ReactNode
  activityLabel: ActivityLabel
}

/** The group a link in a message leads to; a quiet line when the viewer may not see it. */
export function GroupLinkPreview({
  groupId,
  invite,
  fallback,
  activityLabel,
}: GroupLinkPreviewProps) {
  const { t } = useTranslation()
  const { data: group, isPending } = useQuery({ ...groupQueryOptions(groupId), retry: false })

  if (isPending) return <Skeleton className="h-24 w-full" />
  if (!group) {
    return (
      <div className="flex flex-col gap-1 typo-small wrap-anywhere">
        {fallback}
        <p className="text-muted-foreground">{t("groups.linkPreview.unavailable")}</p>
      </div>
    )
  }
  return (
    <Link
      to="/groups/$groupId"
      params={{ groupId }}
      search={{ invite }}
      className="group/preview block rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <LinkPreviewCard
        kind={t("groups.linkPreview.kind")}
        title={group.name}
        details={[
          [activityLabel(group.activity), group.locationName].filter(Boolean).join(" · "),
          t("groups.detail.members", { count: group.memberCount }),
        ]}
        activity={group.activity.icon}
        foot={
          group.status === "ACTIVE"
            ? t(`groups.approval.${group.approvalMode}`)
            : t("groups.linkPreview.cancelled")
        }
      />
    </Link>
  )
}
