import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"
import { FreeLimitNote } from "@/routes/_ProtectedPages/my-events/-shared/FreeLimitNote"
import { SavedWatchLimit } from "@/routes/_ProtectedPages/my-events/-shared/SavedWatchLimit"
import { useSavedEvents } from "@/routes/_ProtectedPages/my-events/-shared/useSavedEvents"

import { activityName } from "@/features/activity/activityName"
import { PagedListBody } from "@/features/event/components/my-events/PagedListBody"
import { SavedEvents } from "@/features/event/components/my-events/SavedEvents"

/** The overview shows this many saved events; the page of the list has them all. */
const PREVIEW_COUNT = 3

type SavedPreviewProps = {
  userId: string
  now: Date
  /** The page has its loader already, and there is only one at a time. */
  isPageLoading: boolean
}

/** The start of the "Uložené" list on the overview. Nothing while nothing is saved. */
export function SavedPreview({ userId, now, isPageLoading }: SavedPreviewProps) {
  const { t } = useTranslation()
  const headingId = useId()
  const saved = useSavedEvents(userId)
  const { list } = saved
  if (list.isLoading && isPageLoading) return null
  if (!list.isLoading && !list.error && list.items.length === 0) return null

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
    >
      <h2
        id={headingId}
        className="typo-h3 text-foreground"
      >
        {t("myEvents.saved.title")}
      </h2>
      <FreeLimitNote
        userId={userId}
        of="watching"
      />
      <PagedListBody list={{ ...list, hasMore: false }}>
        {(events) => (
          <SavedEvents
            events={events.slice(0, PREVIEW_COUNT)}
            now={now}
            activityLabel={(activity) => activityName(t, activity)}
            onRemove={saved.onRemove}
            onToggleWatch={saved.onToggleWatch}
          />
        )}
      </PagedListBody>
      {list.total > PREVIEW_COUNT ? (
        <Button
          asChild
          variant="ghost"
          className="-ml-4 self-start"
        >
          <Link to={ROUTES.myEventsSaved}>
            {t("myEvents.saved.showAll", { count: list.total })}
          </Link>
        </Button>
      ) : null}
      <SavedWatchLimit
        toggleWatch={saved.toggleWatch}
        isListSettled={saved.isSettled}
      />
    </section>
  )
}
