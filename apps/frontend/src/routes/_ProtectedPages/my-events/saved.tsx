import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { Seo } from "@/components/Seo"
import { useNow } from "@/hooks/useNow"

import { activityName } from "@/features/activity/activityName"
import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import { NoSavedEvents } from "@/features/event/components/my-events/NoSavedEvents"
import { PagedListBody } from "@/features/event/components/my-events/PagedListBody"
import { SavedEvents } from "@/features/event/components/my-events/SavedEvents"

import { FreeLimitNote } from "./-shared/FreeLimitNote"
import { SavedWatchLimit } from "./-shared/SavedWatchLimit"
import { useSavedEvents } from "./-shared/useSavedEvents"

export const Route = createFileRoute("/_ProtectedPages/my-events/saved")({
  component: SavedEventsPage,
})

// Everything the person saved and still decides about. Explains itself while it
// is empty, so a link to it never lands on a blank page.
function SavedEventsPage() {
  const { t } = useTranslation()
  const { data: session } = useSuspenseQuery(authSessionQueryOptions())
  const userId = session?.user.id ?? ""
  const now = useNow()
  const saved = useSavedEvents(userId)

  return (
    <>
      <Seo title={t("myEvents.saved.title")} />
      <section className="mx-auto flex w-full max-w-column-5xl flex-col gap-6 px-page py-6 md:py-12">
        <div>
          <BackLink
            to={ROUTES.myEvents}
            label={t("myEvents.back")}
          />
          <h1 className="typo-h1 text-foreground">{t("myEvents.saved.title")}</h1>
        </div>
        <FreeLimitNote
          userId={userId}
          of="watching"
        />
        <PagedListBody
          list={saved.list}
          empty={<NoSavedEvents />}
        >
          {(events) => (
            <SavedEvents
              events={events}
              now={now}
              activityLabel={(activity) => activityName(t, activity)}
              onRemove={saved.onRemove}
              onToggleWatch={saved.onToggleWatch}
            />
          )}
        </PagedListBody>
      </section>
      <SavedWatchLimit
        toggleWatch={saved.toggleWatch}
        isListSettled={saved.isSettled}
      />
    </>
  )
}
