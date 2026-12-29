import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import type { FriendListSort } from "@/features/friendship/api/friendshipSchemas"
import { FriendRequests } from "@/features/friendship/components/friends/FriendRequests"
import { FriendSearch } from "@/features/friendship/components/friends/FriendSearch"
import { FriendsList } from "@/features/friendship/components/friends/FriendsList"
import { FriendsTabs } from "@/features/friendship/components/friends/FriendsTabs"
import type { FriendsTab } from "@/features/friendship/lib/friendsSearch"

type FriendsSectionProps = {
  tab: FriendsTab
  /** The order of the friends, from the address. */
  sort?: FriendListSort
  /** "Vyhledat uživatele": the text searched and the one in the field. */
  search?: {
    text: string
    typed: string
    onTypedChange: (typed: string) => void
  }
  /**
   * The events of my friends; the event feature owns them. `preview`
   * (the nearest few) stands above the friends, `list` is „Akce přátel“.
   */
  friendsEvents?: { preview: ReactNode; list: ReactNode }
  /** The way to Najdi parťáka; the partner feature owns it. */
  partnerEntry?: ReactNode
  /** "Napsat zprávu" on each friend; the chat feature owns it. */
  messageAction?: (friend: { id: string; name: string }) => ReactNode
}

/**
 * Přátelé: one place for the friends, their events, the friend requests
 * and finding people.
 */
export function FriendsSection({
  tab,
  sort = "newest",
  search,
  friendsEvents,
  partnerEntry,
  messageAction,
}: FriendsSectionProps) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-6">
      <h1 className="typo-h1 text-foreground">{t("friends.title")}</h1>
      <FriendsTabs active={tab} />
      <section
        aria-label={t(`friends.tabs.${tab}`)}
        className="flex flex-col gap-3"
      >
        {tab === "search" ? (
          search ? (
            <FriendSearch {...search} />
          ) : null
        ) : tab === "requests" ? (
          <FriendRequests />
        ) : tab === "events" ? (
          friendsEvents?.list
        ) : (
          <div className="flex flex-col gap-8">
            {partnerEntry}
            {friendsEvents?.preview}
            <FriendsList
              sort={sort}
              messageAction={messageAction}
            />
          </div>
        )}
      </section>
    </div>
  )
}
