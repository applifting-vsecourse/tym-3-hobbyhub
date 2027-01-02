import { useState } from "react"
import { useInfiniteQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { History } from "lucide-react"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/Seo"
import { Button } from "@/components/ui/button"
import { useMediaQuery, WIDE_QUERY } from "@/hooks/useMediaQuery"
import { useNow } from "@/hooks/useNow"

import { activityName } from "@/features/activity/activityName"
import { authSessionQueryOptions } from "@/features/auth/api/authSessionQueryOptions"
import {
  myRemindersQueryOptions,
  myUpcomingEventsQueryOptions,
} from "@/features/event/api/myEventsQueryOptions"
import { NextEvent } from "@/features/event/components/my-events/NextEvent"
import { NoNextEvent } from "@/features/event/components/my-events/NoNextEvent"
import { PagedListBody } from "@/features/event/components/my-events/PagedListBody"
import { Reminders } from "@/features/event/components/my-events/Reminders"
import { UpcomingEvents } from "@/features/event/components/my-events/UpcomingEvents"
import { splitNextEvent } from "@/features/event/lib/myEvents"
import { toPagedList } from "@/features/event/lib/pagedList"
import { usePremiumReturn } from "@/features/premium/hooks/usePremiumReturn"

import { ApplicationSheet, type ApplicationSheetState } from "./-index/ApplicationSheet"
import { InviteSheet, type InviteTarget } from "./-index/InviteSheet"
import { SavedPreview } from "./-index/SavedPreview"
import { FreeLimitNote } from "./-shared/FreeLimitNote"

export const Route = createFileRoute("/_ProtectedPages/my-events/")({
  // The tabs this page had before; links to them are still around.
  validateSearch: z.object({
    tab: z.enum(["hosted", "interested"]).optional().catch(undefined),
  }),
  beforeLoad: ({ search }) => {
    if (search.tab === "interested") throw redirect({ to: ROUTES.myEventsSaved, replace: true })
  },
  component: MyEventsPage,
})

// What the person is off to next, what waits for them, the rest of what is
// ahead and what they saved. What is over has a page of its own. The layout
// around the page sends visitors without a session to the sign-in, so there is
// one.
function MyEventsPage() {
  const { t } = useTranslation()
  const { data: session } = useSuspenseQuery(authSessionQueryOptions())
  const userId = session?.user.id ?? ""
  // Renewed every minute, so a page left open stops offering what its time has passed.
  const now = useNow()
  const isWide = useMediaQuery(WIDE_QUERY)
  const upcoming = toPagedList(useInfiniteQuery(myUpcomingEventsQueryOptions(userId)))
  // A failure hides the reminders, not the page: each of them is also on its event.
  const reminders = useQuery(myRemindersQueryOptions(userId)).data ?? []
  // The event stays chosen after its sheet closes, so it animates out with its content.
  const [sheet, setSheet] = useState<ApplicationSheetState>({ eventId: null, step: null })
  const [invited, setInvited] = useState<(InviteTarget & { isOpen: boolean }) | null>(null)
  const invite = ({ event, canBoost }: InviteTarget) =>
    setInvited({ event, canBoost, isOpen: true })

  // A page kept for a while may hold an event that has ended since.
  const ahead = upcoming.items.filter(({ event }) => event.endAt > now)
  const { next, others } = splitNextEvent(ahead)
  // Back from paying for premium to get an event noticed: on to the choice.
  const paid = usePremiumReturn("boost", t("eventBoost.offer.returned"))
  const [hasResumed, setHasResumed] = useState(false)
  const paidFor = hasResumed ? undefined : ahead.find(({ event }) => event.id === paid?.draft)
  if (paidFor) {
    setHasResumed(true)
    invite(paidFor)
  }
  const reminderList = (
    <Reminders
      reminders={reminders}
      now={now}
      isFolded={!isWide}
      onInvite={invite}
    />
  )

  return (
    <>
      <Seo title={t("myEvents.title")} />
      <section className="mx-auto flex w-full max-w-page flex-col gap-6 px-page py-6 md:py-12">
        <div className="flex items-center justify-between gap-4">
          <h1 className="typo-h1 text-foreground">{t("myEvents.title")}</h1>
          <Button
            asChild
            variant="ghost"
            className="-mr-3"
          >
            <Link to={ROUTES.myEventsHistory}>
              <History aria-hidden />
              {t("myEvents.history.link")}
            </Link>
          </Button>
        </div>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] 2xl:gap-12">
          <div className="flex min-w-0 flex-col gap-8">
            <PagedListBody
              list={{ ...upcoming, items: ahead, hasMore: false }}
              empty={<NoNextEvent />}
            >
              {() =>
                next ? (
                  <NextEvent
                    upcoming={next}
                    now={now}
                    onCancel={(event) => setSheet({ eventId: event.id, step: "cancel" })}
                    onInvite={invite}
                  />
                ) : (
                  <NoNextEvent />
                )
              }
            </PagedListBody>
            {isWide ? null : reminderList}
            {others.length > 0 ? (
              <UpcomingEvents
                list={{ ...upcoming, items: others, error: null }}
                now={now}
                activityLabel={(activity) => activityName(t, activity)}
                onAction={(step, { event }) => setSheet({ eventId: event.id, step })}
                note={
                  <FreeLimitNote
                    userId={userId}
                    of="events"
                  />
                }
              />
            ) : null}
          </div>
          <div className="flex min-w-0 flex-col gap-8">
            {isWide ? reminderList : null}
            <SavedPreview
              userId={userId}
              now={now}
            />
          </div>
        </div>
      </section>
      <ApplicationSheet
        events={ahead.map(({ event }) => event)}
        state={sheet}
        onStepChange={(step) => setSheet((shown) => ({ ...shown, step }))}
      />
      {invited ? (
        <InviteSheet
          // Every event starts at the message again.
          key={invited.event.id}
          target={invited}
          userId={userId}
          now={now}
          isOpen={invited.isOpen}
          onOpenChange={(isOpen) => setInvited({ ...invited, isOpen })}
        />
      ) : null}
    </>
  )
}
