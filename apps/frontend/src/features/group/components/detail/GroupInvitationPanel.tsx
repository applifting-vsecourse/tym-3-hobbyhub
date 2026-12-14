import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { ROUTES } from "@/app/routes"
import { StatusBadge } from "@/components/hobbyhub/StatusBadge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { errorCodesOf } from "@/lib/apiError"

import {
  acceptGroupInvitation,
  declineGroupInvitation,
  type MyGroupInvitation,
} from "@/features/group/api/groupInvitation"
import { groupKeys } from "@/features/group/api/groupKeys"

type GroupInvitationPanelProps = {
  groupId: string
  /** The token of the link the page was opened with, if any. */
  invite: string | undefined
  /** Null for a visitor: they sign in or up first, and come back here. */
  invitation: MyGroupInvitation | null
  /** Encoded address of this page, so signing in or up returns here. */
  from: string
  /**
   * The page has a link, but the session or the invitation is still on its
   * way: hold the place, so the membership panel does not flash first.
   */
  isLoading?: boolean
}

const REFUSALS = ["INVALID", "NOT_FOR_YOU", "EMAIL_NOT_VERIFIED", "IS_MEMBER"] as const

/**
 * Pozvánka do skupiny (#296, ADR-0048): in place of the membership panel
 * while there is an invitation to answer. Accepting makes the person a
 * member at once, whatever the group's approval mode.
 */
export function GroupInvitationPanel({
  groupId,
  invite,
  invitation,
  from,
  isLoading = false,
}: GroupInvitationPanelProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  // Membership, member count, the request and the invitation itself.
  const refresh = () => queryClient.invalidateQueries({ queryKey: groupKeys.all() })

  const onError = (error: unknown) => {
    const refusal = errorCodesOf(error).find((code) =>
      (REFUSALS as readonly string[]).includes(code),
    )
    toast.error(
      refusal
        ? t(`groups.invitation.answer.refused.${refusal}`)
        : t("groups.invitation.answer.failed"),
    )
    void refresh()
  }
  const accept = useMutation({
    mutationFn: () => acceptGroupInvitation(groupId, invite),
    onSuccess: async () => {
      toast.success(t("groups.invitation.answer.accepted"))
      await refresh()
    },
    onError,
  })
  const decline = useMutation({
    mutationFn: () => declineGroupInvitation(groupId, invite),
    onSuccess: async () => {
      toast.success(t("groups.invitation.answer.declined"))
      await refresh()
    },
    onError,
  })
  const isBusy = accept.isPending || decline.isPending

  let content
  if (isLoading) {
    content = (
      <div
        role="status"
        aria-label={t("groups.invitation.loading")}
        className="flex w-full flex-col gap-3"
      >
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-9 w-40" />
      </div>
    )
  } else if (invitation === null) {
    content = (
      <>
        <p className="typo-body text-foreground">{t("groups.invitation.visitor.text")}</p>
        <Button asChild>
          <Link
            to={ROUTES.signup}
            search={{ from }}
          >
            {t("groups.invitation.visitor.signUp")}
          </Link>
        </Button>
        <p className="typo-small text-muted-foreground">
          {t("groups.detail.membership.hasAccount")}{" "}
          <Link
            to={ROUTES.login}
            search={{ from }}
            className="font-medium text-foreground underline underline-offset-4"
          >
            {t("groups.detail.membership.signIn")}
          </Link>
        </p>
      </>
    )
  } else if (invitation.state === "INVALID" || invitation.state === "NOT_FOR_YOU") {
    content = (
      <>
        <StatusBadge status="cancelled">{t("groups.invitation.unusable")}</StatusBadge>
        <p className="typo-small text-muted-foreground">
          {t(`groups.invitation.state.${invitation.state}`)}
        </p>
      </>
    )
  } else {
    const until = invitation.expiresAt
      ? new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "numeric" }).format(
          invitation.expiresAt,
        )
      : null
    const isEmailUnverified = invitation.state === "EMAIL_NOT_VERIFIED"
    content = (
      <>
        <p className="typo-body text-foreground">{t("groups.invitation.text")}</p>
        {until ? (
          <p className="typo-small text-muted-foreground">
            {t("groups.invitation.until", { date: until })}
          </p>
        ) : null}
        {isEmailUnverified ? (
          <p className="typo-small text-muted-foreground">
            {t("groups.invitation.state.EMAIL_NOT_VERIFIED")}
          </p>
        ) : null}
        <Button
          disabled={isBusy || isEmailUnverified}
          onClick={() => accept.mutate()}
        >
          {accept.isPending ? (
            <Loader2
              aria-hidden
              className="animate-spin"
            />
          ) : null}
          {t("groups.invitation.accept")}
        </Button>
        <Button
          variant="outline"
          disabled={isBusy}
          onClick={() => decline.mutate()}
        >
          {decline.isPending ? (
            <Loader2
              aria-hidden
              className="animate-spin"
            />
          ) : null}
          {t("groups.invitation.decline")}
        </Button>
      </>
    )
  }

  return (
    <aside
      aria-labelledby="invitation-heading"
      className="flex h-fit flex-col items-start gap-3 lg:rounded-lg lg:border lg:border-border lg:p-4"
    >
      <h2
        id="invitation-heading"
        className="typo-label-lg text-muted-foreground"
      >
        {t("groups.invitation.title")}
      </h2>
      {content}
    </aside>
  )
}
