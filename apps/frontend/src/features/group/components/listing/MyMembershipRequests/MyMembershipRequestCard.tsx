import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { StatusBadge, type Status } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"

import type { MyMembershipRequest } from "@/features/group/api/membershipRequestSchemas"
import { linkClassName } from "@/features/group/components/listing/MyMembershipRequests/linkClassName"

const BADGES: Record<MyMembershipRequest["status"], Status> = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  WITHDRAWN: "neutral",
  CLOSED: "neutral",
  GROUP_CANCELLED: "neutral",
}

type MyMembershipRequestCardProps = {
  request: MyMembershipRequest
  hasStatus: boolean
  onWithdraw?: () => void
}

/**
 * One request as its applicant sees it: where, how it stands, and when. A
 * withdrawn one is told apart by its badge alone, at full contrast, and the
 * group stays a link, because a new request starts there.
 */
export function MyMembershipRequestCard({
  request,
  hasStatus,
  onWithdraw,
}: MyMembershipRequestCardProps) {
  const { t, i18n } = useTranslation()
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" })
  const { status, group } = request

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="typo-title break-words text-foreground">
          {group.isOpen ? (
            <Link
              to="/groups/$groupId"
              params={{ groupId: group.id }}
              className={linkClassName}
            >
              {group.name}
            </Link>
          ) : (
            group.name
          )}
        </h3>
        {hasStatus ? (
          <StatusBadge status={BADGES[status]}>
            {status === "PENDING" || status === "REJECTED"
              ? undefined
              : t(`groups.myRequests.status.${status}`)}
          </StatusBadge>
        ) : null}
      </div>
      <p className="typo-small text-muted-foreground">
        {t("groups.myRequests.requestedAt", { date: date.format(request.requestedAt) })}
        {request.decidedAt && status !== "PENDING" && status !== "GROUP_CANCELLED"
          ? ` · ${t(`groups.myRequests.decidedAt.${status}`, {
              date: date.format(request.decidedAt),
            })}`
          : null}
      </p>
      {status === "GROUP_CANCELLED" ? (
        <p className="typo-small text-muted-foreground">
          {t("groups.myRequests.groupCancelledText")}
        </p>
      ) : null}
      {request.decisionMessage || request.message ? (
        <dl className="flex flex-col gap-3">
          {request.decisionMessage ? (
            <div className="flex flex-col gap-1">
              <dt className="typo-label text-muted-foreground">
                {t("groups.myRequests.decisionMessage")}
              </dt>
              <dd className="typo-body break-words whitespace-pre-line text-foreground">
                {request.decisionMessage}
              </dd>
            </div>
          ) : null}
          {request.message ? (
            <div className="flex flex-col gap-1">
              <dt className="typo-label text-muted-foreground">{t("groups.myRequests.message")}</dt>
              <dd className="typo-body break-words whitespace-pre-line text-foreground">
                {request.message}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {status === "PENDING" && onWithdraw ? (
        <Button
          variant="outline"
          className="self-start"
          onClick={onWithdraw}
        >
          {t("groups.membershipRequest.sent.withdraw")}
        </Button>
      ) : null}
    </article>
  )
}
