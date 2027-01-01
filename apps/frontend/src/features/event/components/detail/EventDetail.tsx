import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { EventPhoto } from "@/components/hobbyhub/cards/EventPhoto"
import { eventPhotoSrc } from "@/components/hobbyhub/cards/eventPhotoSource"
import { SafetyLink } from "@/components/hobbyhub/SafetyLink"
import { useMediaQuery, WIDE_QUERY } from "@/hooks/useMediaQuery"

import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { EventFacts } from "@/features/event/components/detail/EventDetail/EventFacts"
import { EventHeading } from "@/features/event/components/detail/EventDetail/EventHeading"
import { EventRatingSection } from "@/features/event/components/detail/EventDetail/EventRatingSection"
import { EventRoster } from "@/features/event/components/detail/EventDetail/EventRoster"
import { EventStateNotes } from "@/features/event/components/detail/EventDetail/EventStateNotes"
import { EventStatsSection } from "@/features/event/components/detail/EventDetail/EventStatsSection"
import { EventWhenWhere } from "@/features/event/components/detail/EventDetail/EventWhenWhere"
import { LockedComposition } from "@/features/event/components/detail/EventDetail/LockedComposition"
import { FriendsOnEvent } from "@/features/event/components/detail/FriendsOnEvent"
import { eventState, practicalFacts } from "@/features/event/lib/eventDetailFacts"

type EventDetailProps = {
  event: EventDetailData
  /** Display name of the activity; the activity feature owns the translation. */
  activityLabel: string
  /** The button that takes a seat. Hidden for events nobody can ask to join. */
  joinAction: ReactNode
  /** Edit and cancel, for the organizer of an event that has not started. */
  organizerActions?: ReactNode
  /**
   * The invite link of a private event, among the organizer's tools,
   * when the page does not put it beside the promotion inside `organizerActions`.
   */
  inviteLink?: ReactNode
  /** Names the organizer as a link to their profile: only signed-in people can open it. */
  isOrganizerLinked?: boolean
  /**
   * Copy the public link; shown to everyone while the event can still be joined
   * (not once it is full). A private event has `inviteLink` instead.
   */
  shareAction?: ReactNode
  /**
   * "Zajímá mě": save the event to one's list, or take it off. The page
   * decides when it is offered; shown beside the title whatever the state.
   */
  interestAction?: ReactNode
  /**
   * The signed-in person's own place (their request, their seat, their event).
   * Shown instead of the free seat, whatever state the event is in, so a
   * pending request can still be withdrawn once the event fills up.
   */
  ownRequest?: ReactNode
  /**
   * "Hlídat volné místo" on a full event, under the person's own place
   * or where the free seat would be. The page decides when it is offered.
   */
  freeSpotWatch?: ReactNode
  /**
   * The exact place and the contacts, for the organizer and people with a seat.
   * Absent for everyone else, who is told when they appear instead.
   */
  participantInfo?: ReactNode
  /**
   * The exact place for everyone else, when the organizer made the
   * address public. The contacts still wait for a seat.
   */
  publicPlace?: ReactNode
  /** "Nástěnka", for the organizers and people with a seat. */
  noticeboard?: ReactNode
  /** "Nahlásit akci", for a signed-in person who does not organize it. */
  reportAction?: ReactNode
  /**
   * The way to rate the organizer, for someone who had a seat while the
   * rating period is on; then that they have rated. Under the event's state.
   */
  ratingPrompt?: ReactNode
  /**
   * What premium did for the event (promoted, topped), for its main
   * organizer only; under the time and the place.
   */
  careBand?: ReactNode
  /**
   * A freed seat the person knows about before the others (premium); under the
   * time and the place, where the main organizer has `careBand`.
   */
  headStart?: ReactNode
  /** Host the event again once it is over, for its main organizer; under the rating. */
  repeatAction?: ReactNode
  /** How much interest the event drew, for its main organizer only. */
  statistics?: ReactNode
  /**
   * The "Propagovaná akce" badge, for everyone who sees a promoted or topped
   * event; false for the main organizer while `careBand` tells them.
   */
  isPromotedBadgeShown?: boolean
  /**
   * What premium has to say about the event (it is missing players), under the
   * roster card, never inside it: no card in a card.
   */
  premiumTeaser?: ReactNode
  /** The way to the composition of the participants, for whoever has it locked. */
  unlockCompositionAction?: ReactNode
  /** Introduces the composition to a member who sees it for the first time. */
  compositionIntro?: ReactNode
  /**
   * The ad for gear: under the roster where there is a right column, on a
   * narrower screen under the practical facts.
   */
  gearAd?: ReactNode
  /** Injectable so "today" and "over" are stable in tests. */
  now?: Date
}

export function EventDetail({
  event,
  activityLabel,
  joinAction,
  organizerActions,
  inviteLink,
  isOrganizerLinked = false,
  shareAction,
  interestAction,
  ownRequest,
  freeSpotWatch,
  participantInfo,
  publicPlace,
  noticeboard,
  reportAction,
  ratingPrompt,
  careBand,
  headStart,
  repeatAction,
  statistics,
  isPromotedBadgeShown = true,
  premiumTeaser,
  unlockCompositionAction,
  compositionIntro,
  gearAd,
  now = new Date(),
}: EventDetailProps) {
  const { t, i18n } = useTranslation()
  const isWide = useMediaQuery(WIDE_QUERY)
  const state = eventState(event, now)
  const isHidden = event.hiddenReason !== null
  const photoSrc = eventPhotoSrc(event.imageUrl)

  return (
    // On a large screen the photo and the roster share the right
    // column, one under the other and equally wide; the description keeps its
    // line length on the left. On a phone the photo still opens the page.
    // The second row takes what is left, or a tall right column would push the
    // description away from the time and the place.
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-8 xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-x-12">
      <header className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
        <div className="flex flex-col gap-2">
          <EventHeading
            event={event}
            activityLabel={activityLabel}
            state={state}
            isHidden={isHidden}
            isPromotedBadgeShown={isPromotedBadgeShown}
            shareAction={shareAction}
            interestAction={interestAction}
          />
          {/* Which of my friends go, or were there once it is over,
              right under the title, before the time and the place. */}
          {event.friends ? (
            <FriendsOnEvent
              friends={event.friends}
              period={event.endAt > now ? "upcoming" : "past"}
              variant="band"
            />
          ) : null}
          <EventStateNotes
            event={event}
            state={state}
            isHidden={isHidden}
          />
          {ratingPrompt}
          {repeatAction}
        </div>
        <EventWhenWhere
          event={event}
          now={now}
        />
        {careBand}
        {headStart}
      </header>

      {/* One column from `lg`; on a phone its two parts take their own places. */}
      <div className="contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-4">
        {photoSrc ? (
          // Decorative: the title says what the event is.
          <EventPhoto
            src={photoSrc}
            alt=""
            rounding="xl"
            className="h-48 max-lg:order-first md:h-72 lg:aspect-video lg:h-auto"
          />
        ) : null}
        <EventRoster
          event={event}
          state={state}
          isHidden={isHidden}
          joinAction={joinAction}
          ownRequest={ownRequest}
          freeSpotWatch={freeSpotWatch}
          isOrganizerLinked={isOrganizerLinked}
          organizerActions={organizerActions}
          inviteLink={inviteLink}
        />
        {premiumTeaser}
        {isWide ? gearAd : null}
      </div>

      <div className="flex flex-col gap-8 lg:col-start-1 lg:row-start-2">
        <p className="max-w-prose typo-body-lg break-words whitespace-pre-line text-foreground">
          {event.description}
        </p>

        <EventFacts facts={practicalFacts(t, event, i18n.language, Boolean(participantInfo))} />

        {isWide ? null : gearAd}

        {participantInfo ?? (
          <>
            {publicPlace}
            {!isHidden && (state === "open" || state === "full") ? (
              <p className="typo-small text-muted-foreground">
                {t(
                  event.isAddressPublic
                    ? "events.detail.hiddenContacts"
                    : "events.detail.hiddenInfo",
                )}
              </p>
            ) : null}
          </>
        )}

        {noticeboard}

        <EventRatingSection rating={event.rating} />
        {event.statsAccess === "VISIBLE" ? (
          <EventStatsSection
            stats={event.stats}
            minParticipants={event.statsMinParticipants}
            intro={compositionIntro}
          />
        ) : null}
        {/* Whoever could still join; once it is over, there is nothing to buy it for. */}
        {event.statsAccess === "LOCKED" && (state === "open" || state === "full") ? (
          <LockedComposition
            takenCount={event.takenCount}
            unlockAction={unlockCompositionAction}
          />
        ) : null}
        {statistics}

        {/* Before meeting people one does not know, never for a hidden event. */}
        {!isHidden && (state === "open" || state === "full" || state === "started") ? (
          <SafetyLink />
        ) : null}

        {reportAction ? <div className="border-t border-border pt-4">{reportAction}</div> : null}
      </div>
    </div>
  )
}
