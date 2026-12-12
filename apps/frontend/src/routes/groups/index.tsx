import { useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AppShell } from "@/app/AppShell"
import { Loader } from "@/components/hobbyhub/Loader"
import type { EventsView } from "@/components/hobbyhub/navigation/ViewToggle"
import { Seo } from "@/components/Seo"
import { cn } from "@/lib/utils"
import { DiscoverTab } from "@/routes/groups/-index/DiscoverTab"
import { GroupsHeader } from "@/routes/groups/-index/GroupsHeader"

import { activityName } from "@/features/activity/activityName"
import { useSession } from "@/features/auth/hooks/useSession"
import { eventsListSearchSchema } from "@/features/event/lib/eventsSearch"
import type { ActivityLabel } from "@/features/group/components/GroupCard"
import { GroupTabs } from "@/features/group/components/listing/GroupTabs"
import { MyGroups } from "@/features/group/components/listing/MyGroups"
import { MyMembershipRequests } from "@/features/group/components/listing/MyMembershipRequests"

// "Objevit" is always the first tab and the default, so it has no param (like the
// event pages); anything unknown falls back to it. The filters of the list are
// the event list's, minus the dates a group does not have.
const groupsSearchSchema = eventsListSearchSchema
  .pick({
    activity: true,
    q: true,
    location: true,
    place: true,
    placeLat: true,
    placeLng: true,
    radius: true,
  })
  .extend({
    // ADR-0028: the filters only groups have.
    approval: z.enum(["OPEN", "APPROVAL"]).optional().catch(undefined),
    upcoming: z.boolean().optional().catch(undefined),
    sort: z.enum(["newest", "nearest", "members"]).optional().catch(undefined),
    // An old link with ?tab=discover is the same page as no param.
    tab: z
      .enum(["discover", "mine", "requests"])
      .optional()
      .catch(undefined)
      .transform((tab) => (tab === "discover" ? undefined : tab)),
  })

export const Route = createFileRoute("/groups/")({
  component: GroupsPage,
  validateSearch: groupsSearchSchema,
})

// Seznam skupin (F-07.8 #95, #222: laid out like the events). Public: a visitor
// sees the public groups only, without the tabs; "Nová skupina" sends them to
// sign in first.
function GroupsPage() {
  const { t } = useTranslation()
  const { tab = "discover" } = Route.useSearch()
  const { user, isPending: isSessionPending } = useSession()
  const [view, setView] = useState<EventsView>("list")
  const activityLabel: ActivityLabel = (activity) => activityName(t, activity)
  // "Objevit" is one screen like the event list: beside the map the list scrolls on its
  // own, and on a phone the map fills what the filters leave. The other tabs are plain pages.
  const isDiscover = !isSessionPending && (user ? tab === "discover" : true)

  return (
    <>
      <Seo title={t("groups.list.title")} />
      <AppShell
        shellClassName={isDiscover ? cn("lg:h-svh", view === "map" && "max-lg:h-dvh") : undefined}
        className={cn(
          "mx-auto flex w-full max-w-page flex-col gap-6 px-page py-6 md:py-10",
          isDiscover && "lg:min-h-0 lg:overflow-hidden lg:py-6",
          isDiscover && view === "map" && "max-lg:min-h-0 max-lg:overflow-hidden max-lg:py-4",
        )}
      >
        {isSessionPending ? (
          <>
            <GroupsHeader />
            <div className="flex justify-center py-8">
              <Loader
                variant="player"
                label={t("groups.list.loading")}
              />
            </div>
          </>
        ) : user ? (
          tab === "discover" ? (
            <DiscoverTab
              viewerId={user.id}
              activityLabel={activityLabel}
              header={<GroupsHeader tabs={<GroupTabs active={tab} />} />}
              view={view}
              onViewChange={setView}
            />
          ) : (
            <>
              <GroupsHeader tabs={<GroupTabs active={tab} />} />
              {tab === "requests" ? (
                <MyMembershipRequests userId={user.id} />
              ) : (
                <MyGroups activityLabel={activityLabel} />
              )}
            </>
          )
        ) : (
          <DiscoverTab
            viewerId={null}
            activityLabel={activityLabel}
            header={<GroupsHeader />}
            view={view}
            onViewChange={setView}
          />
        )}
      </AppShell>
    </>
  )
}
