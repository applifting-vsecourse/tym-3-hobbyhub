import { useCallback } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/Seo"
import { useSearchText } from "@/hooks/useSearchText"

import { activityName } from "@/features/activity/activityName"
import { useSession } from "@/features/auth/hooks/useSession"
import { WriteMessageButton } from "@/features/chat/components/WriteMessageButton"
import { FriendsEvents } from "@/features/event/components/friends/FriendsEvents"
import { FriendsEventsPreview } from "@/features/event/components/friends/FriendsEventsPreview"
import { FriendsSection } from "@/features/friendship/components/friends/FriendsSection"
import { friendsSearchSchema } from "@/features/friendship/lib/friendsSearch"
import { PartnerEntry } from "@/features/partner/components/PartnerEntry"

export const Route = createFileRoute("/_ProtectedPages/friends")({
  component: FriendsPage,
  validateSearch: friendsSearchSchema,
})

// Přátelé: signed-in only, like everything under _ProtectedPages.
function FriendsPage() {
  const { t } = useTranslation()
  const { tab = "friends", q = "", sort = "newest" } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { user } = useSession()
  // A stable function, so the rows are not rebuilt on every render.
  const activityLabel = useCallback(
    (activity: { name: string; icon: string }) => activityName(t, activity),
    [t],
  )
  // The text follows the typing into the address after a pause, without
  // a history entry per letter, so going back from a profile shows the same people.
  const [typed, setTyped] = useSearchText(
    q,
    (next) =>
      void navigate({
        search: (previous) => ({ ...previous, q: next === "" ? undefined : next }),
        replace: true,
      }),
  )

  return (
    <>
      <Seo title={t("friends.title")} />
      <section className="mx-auto flex w-full max-w-2xl flex-col px-4 py-6 md:py-12">
        <FriendsSection
          tab={tab}
          sort={sort}
          search={{ text: q, typed, onTypedChange: setTyped }}
          partnerEntry={<PartnerEntry />}
          // Writing to a friend; the chat feature owns it.
          messageAction={(friend) => (
            <WriteMessageButton
              friendId={friend.id}
              friendName={friend.name}
              variant="icon"
            />
          )}
          // The events of my friends; the event feature owns them.
          friendsEvents={
            user
              ? {
                  preview: (
                    <FriendsEventsPreview
                      viewerId={user.id}
                      activityLabel={activityLabel}
                    />
                  ),
                  list: (
                    <FriendsEvents
                      viewerId={user.id}
                      activityLabel={activityLabel}
                    />
                  ),
                }
              : undefined
          }
        />
      </section>
    </>
  )
}
