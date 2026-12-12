import { useInfiniteQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { friendsEventsQueryOptions } from "@/features/event/api/friendsEventsQueryOptions"
import { FriendsEventRows } from "@/features/event/components/friends/FriendsEventRows"
import type { FriendsEventsProps } from "@/features/event/components/friends/friendsEventsProps"

/** #226: how many of the nearest events stand above the friends list. */
export const FRIENDS_EVENTS_PREVIEW = 3

/**
 * „Kam jdou přátelé“ (#226) above the friends list: the three nearest events
 * of „Akce přátel“ and the way there. Not there at all while nothing is
 * planned, or when it did not load: the friends below matter more.
 */
export function FriendsEventsPreview({
  viewerId,
  activityLabel,
  now = new Date(),
}: FriendsEventsProps) {
  const { t } = useTranslation()
  const query = useInfiniteQuery(friendsEventsQueryOptions(viewerId))
  const items = query.data?.pages[0]?.items.slice(0, FRIENDS_EVENTS_PREVIEW) ?? []
  if (items.length === 0) return null

  return (
    <section
      aria-labelledby="friends-events-preview"
      className="flex flex-col gap-1"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2
          id="friends-events-preview"
          className="typo-h3 text-foreground"
        >
          {t("events.friendsEvents.previewTitle")}
        </h2>
        <Button
          asChild
          variant="link"
          className="h-11 px-0 md:h-9"
        >
          <Link
            to={ROUTES.friends}
            search={{ tab: "events" }}
          >
            {t("events.friendsEvents.all")}
          </Link>
        </Button>
      </div>
      <FriendsEventRows
        items={items}
        activityLabel={activityLabel}
        now={now}
        label={t("events.friendsEvents.previewTitle")}
      />
    </section>
  )
}
