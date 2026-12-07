import { useState } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { createFileRoute, useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppShell } from "@/app/AppShell"
import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { NotFound } from "@/components/Error/NotFound"
import { Loader } from "@/components/hobbyhub/Loader"
import { Seo } from "@/components/Seo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { HTTPError } from "@/lib/api-client"
import { inviteSearchSchema } from "@/lib/eventInvite"

import { activityName } from "@/features/activity/activityName"
import { useSession } from "@/features/auth/hooks/useSession"
import { encodeRedirectUri } from "@/features/auth/lib/redirect"
import { groupEventsQueryOptions } from "@/features/event/api/groupEventsQueryOptions"
import { GroupEvents } from "@/features/event/components/GroupEvents"
import { PeoplePicker } from "@/features/friendship/components/PeoplePicker"
import { myGroupInvitationQueryOptions } from "@/features/group/api/groupInvitation"
import { groupQueryOptions } from "@/features/group/api/groupQueryOptions"
import {
  groupMembersQueryOptions,
  pendingMembershipRequestsQueryOptions,
} from "@/features/group/api/membershipRequestQueryOptions"
import { GroupAdminPanel } from "@/features/group/components/GroupAdminPanel"
import { GroupDetail } from "@/features/group/components/GroupDetail"
import { GroupInvitationPanel } from "@/features/group/components/GroupInvitationPanel"
import { GroupMembershipPanel } from "@/features/group/components/GroupMembershipPanel"
import { GroupMembersPreview } from "@/features/group/components/GroupMembersPreview"
import { InviteToGroupSheet } from "@/features/group/components/InviteToGroupSheet"
import {
  MembershipRequestSheet,
  type MembershipSheetStep,
} from "@/features/group/components/MembershipRequestSheet"
import { SimilarGroups } from "@/features/group/components/SimilarGroups"
import { useGroupMembershipState } from "@/features/group/hooks/useGroupMembershipState"
import { isInvitationLoading } from "@/features/group/lib/invitationLoading"

const groupSearchSchema = z.object({
  // F-07.2: the upcoming events are the default and have no param; anything
  // unknown falls back to them.
  events: z.enum(["past"]).optional().catch(undefined),
  // #296: the token of a personal invitation's link, checked like an event's.
  ...inviteSearchSchema.shape,
})

export const Route = createFileRoute("/groups/$groupId")({
  validateSearch: groupSearchSchema,
  component: GroupDetailPage,
})

// Public detail (F-02.5): outside the protected pages, so a visitor can open it
// from an event. A signed-in user asks to join right here (F-07.3), and the
// group's members see the members and its admins the requests.
function GroupDetailPage() {
  const { groupId } = Route.useParams()
  const { t } = useTranslation()
  const location = useLocation()
  const { user, isPending: isSessionPending } = useSession()
  const membership = useGroupMembershipState(groupId, {
    userId: user?.id ?? null,
    isPending: isSessionPending,
  })
  const groupQuery = useQuery(groupQueryOptions(groupId))
  // F-07.2, #269: everyone may see the past; a non-member gets the public
  // events and the group-only ones only as blurred places.
  const search = Route.useSearch()
  const isMember = membership.view === "member"
  const period = search.events ?? "upcoming"
  const eventsQuery = useInfiniteQuery({
    ...groupEventsQueryOptions(groupId, period, { userId: user?.id ?? null, isMember }),
    // Who is looking decides what comes back: wait until that is known.
    enabled: membership.view !== "loading",
  })
  const groupEvents = eventsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const requestsQuery = useQuery({
    ...pendingMembershipRequestsQueryOptions(groupId),
    enabled: membership.isAdmin,
  })
  const membersQuery = useQuery({
    ...groupMembersQueryOptions(groupId),
    enabled: membership.view === "member",
  })
  // The sheet lives here, not in the panel: sending a request swaps the button
  // for the pending request, and the sheet has to survive that.
  const [sheetStep, setSheetStep] = useState<MembershipSheetStep | null>(null)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  // #296: the invitation of the link, or one waiting for the user's address
  // (from the bell). A visitor with a link signs in or up first.
  const invitationQuery = useQuery({
    ...myGroupInvitationQueryOptions(groupId, user?.id ?? "", search.invite),
    // A member has nothing to answer; the membership is known first.
    enabled: Boolean(user) && membership.view !== "loading" && !isMember,
  })
  const invitation = user ? invitationQuery.data : undefined
  const isVisitorWithInvite = !user && !isSessionPending && search.invite !== undefined
  const isAnsweringInvitation =
    isVisitorWithInvite ||
    (!isMember && (invitation?.state === "VALID" || invitation?.state === "EMAIL_NOT_VERIFIED"))
  // #296: with a link, the invitation decides the panel; until it is known,
  // its place is held rather than showing the request to join first.
  const isWaitingForInvitation = isInvitationLoading({
    hasInvite: search.invite !== undefined,
    isSessionPending,
    isSignedIn: Boolean(user),
    membershipView: membership.view,
    isInvitationPending: invitationQuery.isPending,
  })
  const isInvitationUnusable =
    !isMember && (invitation?.state === "INVALID" || invitation?.state === "NOT_FOR_YOU")

  if (
    groupQuery.isError &&
    groupQuery.error instanceof HTTPError &&
    groupQuery.error.response.status === 404
  ) {
    return (
      <>
        <Seo title={t("groups.detail.title")} />
        <AppShell>
          <NotFound />
        </AppShell>
      </>
    )
  }

  return (
    <>
      <Seo title={groupQuery.data?.name ?? t("groups.detail.title")} />
      <AppShell className="mx-auto w-full max-w-column-6xl px-page py-6 md:py-12">
        {user ? (
          <BackLink
            to={ROUTES.groups}
            label={t("groups.back")}
          />
        ) : (
          <BackLink
            to={ROUTES.events}
            label={t("groups.detail.backToEvents")}
          />
        )}
        {groupQuery.isPending ? (
          <div className="flex justify-center py-16">
            <Loader
              variant="player"
              label={t("groups.detail.loading")}
            />
          </div>
        ) : groupQuery.isError ? (
          <Alert variant="destructive">
            <AlertTitle>{t("groups.detail.loadError")}</AlertTitle>
            <AlertDescription className="flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void groupQuery.refetch()}
              >
                {t("groups.form.retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <GroupDetail
            group={groupQuery.data}
            activityLabel={activityName(t, groupQuery.data.activity)}
            membershipPanel={
              isWaitingForInvitation || isAnsweringInvitation ? (
                <GroupInvitationPanel
                  groupId={groupId}
                  invite={search.invite}
                  invitation={invitation ?? null}
                  from={encodeRedirectUri(location)}
                  isLoading={isWaitingForInvitation}
                />
              ) : (
                <div className="flex flex-col gap-6">
                  {/* A spent link says so; the usual way in stays open. */}
                  {isInvitationUnusable ? (
                    <GroupInvitationPanel
                      groupId={groupId}
                      invite={search.invite}
                      invitation={invitation}
                      from={encodeRedirectUri(location)}
                    />
                  ) : null}
                  <GroupMembershipPanel
                    groupId={groupId}
                    membership={membership}
                    groupName={groupQuery.data.name}
                    approvalMode={groupQuery.data.approvalMode}
                    from={encodeRedirectUri(location)}
                    onRequest={() => setSheetStep("form")}
                    onWithdraw={() => setSheetStep("withdraw")}
                  />
                </div>
              )
            }
            adminPanel={
              membership.isAdmin ? (
                <GroupAdminPanel
                  groupId={groupId}
                  pendingCount={requestsQuery.data?.length}
                  onInvite={
                    groupQuery.data.status === "ACTIVE" ? () => setIsInviteOpen(true) : undefined
                  }
                />
              ) : undefined
            }
            events={
              <GroupEvents
                groupId={groupId}
                period={period}
                hiddenCount={eventsQuery.data?.pages[0]?.hiddenCount ?? 0}
                events={groupEvents}
                total={eventsQuery.data?.pages[0]?.total ?? 0}
                activityLabel={(activity) => activityName(t, activity)}
                isLoading={eventsQuery.isPending}
                error={eventsQuery.error}
                onReload={() => void eventsQuery.refetch()}
                hasMore={eventsQuery.hasNextPage}
                isLoadingMore={eventsQuery.isFetchingNextPage}
                onLoadMore={() => void eventsQuery.fetchNextPage()}
              />
            }
            membersPreview={
              membership.view === "member" && membersQuery.data ? (
                <GroupMembersPreview
                  groupId={groupId}
                  members={membersQuery.data}
                />
              ) : undefined
            }
          />
        )}
        {groupQuery.data ? (
          <SimilarGroups
            groupId={groupId}
            viewerId={user?.id ?? null}
            activityLabel={(activity) => activityName(t, activity)}
          />
        ) : null}
        {membership.isAdmin ? (
          <InviteToGroupSheet
            groupId={groupId}
            isOpen={isInviteOpen}
            onOpenChange={setIsInviteOpen}
            peopleSearch={(props) => <PeoplePicker {...props} />}
          />
        ) : null}
        {user ? (
          <MembershipRequestSheet
            groupId={groupId}
            // What the server says the admins will see; the session's own
            // fields stand in while it loads or when it failed.
            applicant={
              membership.applicant ?? {
                name: user.name,
                image: null,
                bio: null,
                hasVerifiedEmail: user.emailVerified,
              }
            }
            step={sheetStep}
            onStepChange={setSheetStep}
          />
        ) : null}
      </AppShell>
    </>
  )
}
