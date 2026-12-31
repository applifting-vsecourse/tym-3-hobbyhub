import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useLocation, useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { AppShell } from "@/app/AppShell"
import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/BackLink"
import { NotFound } from "@/components/Error/NotFound"
import { Loader } from "@/components/hobbyhub/Loader"
import { missingCount } from "@/components/hobbyhub/seats/capacity"
import { Seo } from "@/components/Seo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { HTTPError } from "@/lib/api-client"

import { activityName } from "@/features/activity/activityName"
import { useSession } from "@/features/auth/hooks/useSession"
import { encodeRedirectUri } from "@/features/auth/lib/redirect"
import { eventInterestKeys } from "@/features/event-interest/api/eventInterestKeys"
import { eventInterestQueryOptions } from "@/features/event-interest/api/eventInterestQueryOptions"
import { EventHeadStart } from "@/features/event-interest/components/EventHeadStart"
import { InterestAction } from "@/features/event-interest/components/InterestAction"
import { useToggleEventInterest } from "@/features/event-interest/hooks/useToggleEventInterest"
import { EventCareBand } from "@/features/event-promotion/components/EventCareBand"
import { PromoteEventAction } from "@/features/event-promotion/components/PromoteEventAction"
import { PromotionCheckoutOutcome } from "@/features/event-promotion/components/PromotionCheckoutOutcome"
import { useCountEventView } from "@/features/event-statistics/hooks/useCountEventView"
import { TopEventAction } from "@/features/event-topping/components/TopEventAction"
import { ToppingCheckoutOutcome } from "@/features/event-topping/components/ToppingCheckoutOutcome"
import { eventDetailQueryOptions } from "@/features/event/api/eventDetailQueryOptions"
import { eventKeys } from "@/features/event/api/eventKeys"
import type { EventDetail as EventDetailData } from "@/features/event/api/eventSchemas"
import { participantInfoQueryOptions } from "@/features/event/api/participantInfoQueryOptions"
import { InviteLinkAction } from "@/features/event/components/actions/InviteLinkAction"
import { OrganizerActions } from "@/features/event/components/actions/OrganizerActions"
import { ShareEventAction } from "@/features/event/components/actions/ShareEventAction"
import { EventApproximatePlace } from "@/features/event/components/detail/EventApproximatePlace"
import { EventDetail } from "@/features/event/components/detail/EventDetail"
import { EventPlace } from "@/features/event/components/detail/EventPlace"
import { SimilarEvents } from "@/features/event/components/detail/SimilarEvents"
import { eventClock, eventDate, eventPlaceAndLevel } from "@/features/event/lib/eventLabels"
import { GearAd } from "@/features/gear-ad/components/GearAd"
import { GearPrompt } from "@/features/gear-ad/components/GearPrompt"
import { myRequestQueryOptions } from "@/features/participation-request/api/myRequestQueryOptions"
import {
  ParticipationRequestSheet,
  type RequestSheetStep,
} from "@/features/participation-request/components/ParticipationRequestSheet"
import { ownSeatView } from "@/features/participation-request/lib/joinPanel"
import { PromoteEventOffer } from "@/features/premium/components/offers/PromoteEventOffer"
import { TopEventOffer } from "@/features/premium/components/offers/TopEventOffer"
import { PremiumIntro } from "@/features/premium/components/reminders/PremiumIntro"
import { useSubscription } from "@/features/premium/hooks/usePremium"
import { eventRatingStateQueryOptions } from "@/features/rating/api/ratingQueryOptions"
import { RateOrganizerPrompt } from "@/features/rating/components/RateOrganizerPrompt"
import { RateParticipantsPrompt } from "@/features/rating/components/RateParticipantsPrompt"
import { ReportAction } from "@/features/report/components/ReportAction"

import {
  eventDetailRights,
  eventPremiumRights,
  freeSpotWatchOffer,
  interestOffer,
  type ToggleOffer,
} from "./-detail/eventDetailRights"
import { eventDetailSearchSchema } from "./-detail/eventDetailSearch"
import { EventJoinAction } from "./-detail/EventJoinAction"
import { EventNoticeboard } from "./-detail/EventNoticeboard"
import { EventParticipantInfo } from "./-detail/EventParticipantInfo"
import { EventPremiumTeaser } from "./-detail/EventPremiumTeaser"
import { EventStatisticsSection } from "./-detail/EventStatisticsSection"
import { FreeSpotWatchPanel } from "./-detail/FreeSpotWatchPanel"
import { announceHeadStartSeat, mayHeadStartRun } from "./-detail/headStartSeat"
import { joinLabelKey, joinsAsSubstitute } from "./-detail/joinLabel"
import { OwnSeatPanel } from "./-detail/OwnSeatPanel"
import { RepeatEventSection } from "./-detail/RepeatEventSection"
import { UnlockComposition } from "./-detail/UnlockComposition"
import { useEventDetailReturn } from "./-detail/useEventDetailReturn"
import { useFreeSpotWatching } from "./-detail/useFreeSpotWatching"
import { useGearOffer } from "./-detail/useGearOffer"

export const Route = createFileRoute("/events/$eventId")({
  validateSearch: eventDetailSearchSchema,
  component: EventDetailPage,
})

// The map pin of the event: the place with a seat or without one.
const pinOf = (event: EventDetailData) => ({
  activity: event.activity.icon,
  title: event.title,
  state:
    missingCount({ taken: event.takenCount, min: event.minParticipants }) > 0
      ? ("missing" as const)
      : ("full" as const),
})

// "Zajímá mě" as the rules offer it; a visitor is sent to sign in.
function interestActionOf(offer: ToggleOffer, from: string, onToggle: (isSaved: boolean) => void) {
  if (offer === null) return undefined
  if (offer.kind === "signIn") return <InterestAction signInFrom={from} />
  return (
    <InterestAction
      isSaved={offer.isOn}
      onToggle={() => onToggle(!offer.isOn)}
    />
  )
}

// Public detail. A visitor is sent to sign up and brought back here;
// a signed-in user asks to join right on the page.
function EventDetailPage() {
  const { eventId } = Route.useParams()
  const { invite } = Route.useSearch()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const { user, isPending: isSessionPending } = useSession()
  // A group-only event answers by who asks: wait for the session, so
  // a member does not see "not found" first.
  const eventQuery = useQuery({
    ...eventDetailQueryOptions(eventId, user?.id ?? null, invite),
    enabled: !isSessionPending,
  })
  const myRequestQuery = useQuery({
    ...myRequestQueryOptions(eventId, user?.id ?? "", invite),
    enabled: user !== null && eventQuery.data?.hiddenReason == null,
  })

  const ownView = myRequestQuery.data ? ownSeatView(myRequestQuery.data) : null
  const event = eventQuery.data
  useCountEventView({ eventId, invite, isShown: event !== undefined })
  const now = new Date()
  // Who may see and do what: the rules of the visibility matrix.
  const rights = eventDetailRights(
    { event, userId: user?.id ?? null, ownView, isOwnViewKnown: myRequestQuery.isSuccess },
    now,
  )
  const { isHidden, isPrivate, isMainOrganizer, hasInfoRight, organizerActions } = rights
  const infoQuery = useQuery({
    ...participantInfoQueryOptions(eventId, user?.id ?? ""),
    enabled: hasInfoRight,
  })
  // Premium is asked for only for the main organizer; nobody else sees
  // its tools.
  const subscription = useSubscription({ isEnabled: isMainOrganizer })
  const premium = eventPremiumRights(event, rights, subscription, now)
  const { hasPremium, canOfferTopping } = premium
  const arrival = useEventDetailReturn({ canOfferTopping })
  const gearOffer = useGearOffer(event?.activity.icon)
  const inviteAction =
    rights.canShareInvite && user && event ? (
      <InviteLinkAction
        event={event}
        userId={user.id}
        surface="dark"
      />
    ) : undefined
  // Asked only when the rights allow it, since the answer is 404
  // for anyone else; the server says whether the period is still on and what
  // was sent.
  const ratingQuery = useQuery({
    ...eventRatingStateQueryOptions(eventId, user?.id ?? ""),
    enabled: rights.canHaveRating,
  })

  // "Zajímá mě". The signed-in person's own state comes from its own
  // query, never from the public detail, which is the same for everyone.
  const interestQuery = useQuery({
    ...eventInterestQueryOptions(eventId, user?.id ?? ""),
    enabled: rights.hasInterestState,
  })
  const toggleInterest = useToggleEventInterest(eventId, user?.id ?? "")

  const queryClient = useQueryClient()
  // A seat taken at once (automatic approval) changes the roster; a request
  // waiting for the organizer does not, but a refusal may mean the event filled
  // up or started meanwhile. Either way the page shows the latest state.
  const refreshEvent = () => queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
  // Asking to join, or taking the seat, stops the watching for a free
  // seat on the server; the panel shows it at once.
  const refreshAfterRequest = () =>
    Promise.all([
      refreshEvent(),
      queryClient.invalidateQueries({
        queryKey: eventInterestKeys.state(eventId, user?.id ?? ""),
      }),
    ])
  const watching = useFreeSpotWatching(eventId, user?.id ?? "")
  // The sheet lives here, not in the seat panel: sending a request swaps the
  // free seat for the pending request, and the sheet has to survive that.
  const [sheetStep, setSheetStep] = useState<RequestSheetStep | null>(null)

  // Without the invite link, giving up the place on a private event also
  // means the page is gone; go to one's own events instead of "not found".
  const isGoneOnceLeft = isPrivate && invite === undefined
  const isLeavingForGood = isGoneOnceLeft && (sheetStep === "withdraw" || sheetStep === "cancel")
  const leaveForGood = async () => {
    await navigate({ to: ROUTES.myEvents })
    queryClient.removeQueries({ queryKey: eventKeys.detail(eventId) })
  }

  const from = encodeRedirectUri(location)
  const interestViewer = {
    event,
    rights,
    userId: user?.id ?? null,
    isSessionPending,
    interest: interestQuery.data,
  }
  const interestAction = interestActionOf(interestOffer(interestViewer, now), from, (isSaved) =>
    toggleInterest.mutate(isSaved),
  )
  const watchOffer = freeSpotWatchOffer(interestViewer, now)
  const headStartUntil = interestQuery.data?.headStartUntil
  const willBeSubstitute = joinsAsSubstitute(event, myRequestQuery.data, now)
  const joinAction = (
    <EventJoinAction
      label={t(joinLabelKey(event, willBeSubstitute))}
      isSignedIn={user !== null}
      isSessionPending={isSessionPending}
      request={myRequestQuery.data}
      isRequestLoading={myRequestQuery.isPending}
      from={from}
      onRequest={() => setSheetStep("form")}
    />
  )

  if (
    eventQuery.isError &&
    eventQuery.error instanceof HTTPError &&
    eventQuery.error.response.status === 404
  ) {
    return (
      <>
        <Seo title={t("events.detail.title")} />
        <AppShell>
          <NotFound />
        </AppShell>
      </>
    )
  }

  return (
    <>
      <Seo title={eventQuery.data?.title ?? t("events.detail.title")} />
      <AppShell className="mx-auto w-full max-w-column-6xl px-page py-6 md:py-12">
        <BackLink
          to={ROUTES.events}
          label={t("events.detail.back")}
        />
        {user ? (
          <>
            <ToppingCheckoutOutcome
              // Rendered whether or not the address holds a result: it keeps
              // what came of it once the result is dropped from the address.
              key={eventId}
              result={arrival.toppingCheckout}
              onHandled={arrival.dropCheckout}
              className="mb-6"
            />
            <PromotionCheckoutOutcome
              key={`promotion-${eventId}`}
              result={arrival.promotionCheckout}
              onHandled={arrival.dropCheckout}
              className="mb-6"
            />
          </>
        ) : null}
        {eventQuery.isPending ? (
          <div className="flex justify-center py-16">
            <Loader
              variant="player"
              label={t("events.detail.loading")}
            />
          </div>
        ) : eventQuery.isError ? (
          <Alert variant="destructive">
            <AlertTitle>{t("events.detail.loadError")}</AlertTitle>
            <AlertDescription className="flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void eventQuery.refetch()}
              >
                {t("events.list.reload")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <EventDetail
            event={eventQuery.data}
            activityLabel={activityName(t, eventQuery.data.activity)}
            joinAction={joinAction}
            isOrganizerLinked={Boolean(user)}
            shareAction={isPrivate ? undefined : <ShareEventAction event={eventQuery.data} />}
            // Beside the promotion when the organizer's tools are there,
            // on its own once the event started.
            inviteLink={organizerActions.isShown ? undefined : inviteAction}
            interestAction={interestAction}
            freeSpotWatch={
              watchOffer ? (
                <FreeSpotWatchPanel
                  eventId={eventId}
                  offer={watchOffer}
                  signInFrom={from}
                  watching={watching}
                  onPaidWatchingTaken={arrival.onPaidWatchingTaken}
                />
              ) : undefined
            }
            headStart={
              headStartUntil ? (
                <EventHeadStart
                  until={headStartUntil}
                  joinAction={joinAction}
                />
              ) : undefined
            }
            repeatAction={
              premium.hasRepeat ? (
                <RepeatEventSection
                  eventId={eventId}
                  hasPremium={hasPremium}
                />
              ) : undefined
            }
            statistics={
              premium.hasStatistics && user ? (
                <EventStatisticsSection
                  eventId={eventId}
                  userId={user.id}
                  hasPremium={hasPremium}
                />
              ) : undefined
            }
            isPromotedBadgeShown={!premium.isCareBandShown}
            careBand={
              // The main organizer sees what premium did for the event.
              premium.isCareBandShown && user ? (
                <EventCareBand
                  event={eventQuery.data}
                  userId={user.id}
                  hasPremium={hasPremium}
                />
              ) : undefined
            }
            ratingPrompt={
              // Quiet while loading and when it fails: the notification and
              // the overview of one's events lead to the rating too.
              !rights.canHaveRating || !ratingQuery.data ? undefined : isMainOrganizer ? (
                <RateParticipantsPrompt state={ratingQuery.data} />
              ) : (
                <RateOrganizerPrompt state={ratingQuery.data} />
              )
            }
            reportAction={
              rights.canReport ? (
                <ReportAction
                  target={{ type: "EVENT", id: eventId }}
                  targetName={eventQuery.data.title}
                  invite={invite}
                />
              ) : undefined
            }
            premiumTeaser={
              <EventPremiumTeaser
                event={eventQuery.data}
                hasPromotionTeaser={premium.hasPromotionTeaser}
                now={now}
              />
            }
            unlockCompositionAction={
              <UnlockComposition
                isSignedIn={user !== null}
                signInFrom={from}
              />
            }
            // One reminder of premium at a time: the head start speaks first.
            compositionIntro={
              mayHeadStartRun(interestQuery) ? undefined : <PremiumIntro intro="COMPOSITION" />
            }
            gearAd={gearOffer ? <GearAd {...gearOffer} /> : undefined}
            organizerActions={
              organizerActions.isShown && user ? (
                <OrganizerActions
                  event={eventQuery.data}
                  access={organizerActions}
                  surface="dark"
                  promoteAction={
                    inviteAction || premium.canPromote || premium.canOfferPromotion ? (
                      // The premium tools together: the invite link of a
                      // private event, then the promotion, or
                      // its offer to someone without premium.
                      <>
                        {inviteAction}
                        {premium.canPromote ? (
                          <PromoteEventAction
                            event={eventQuery.data}
                            userId={user.id}
                            surface="dark"
                            onPromoted={() => void refreshEvent()}
                            isInitiallyOpen={arrival.isPromotionOpen}
                          />
                        ) : premium.canOfferPromotion ? (
                          <PromoteEventOffer surface="dark" />
                        ) : null}
                      </>
                    ) : undefined
                  }
                  topAction={
                    // ADR-0037: only an event the public list can show.
                    // Without premium the same offer as promoting.
                    premium.canTop ? (
                      <TopEventAction
                        event={eventQuery.data}
                        userId={user.id}
                        isOffered={arrival.isToppingOpen}
                        onOfferShown={arrival.dropToppingOffer}
                        surface="dark"
                      />
                    ) : canOfferTopping ? (
                      <TopEventOffer
                        startAt={eventQuery.data.startAt}
                        surface="dark"
                      />
                    ) : undefined
                  }
                />
              ) : null
            }
            participantInfo={
              hasInfoRight ? (
                <EventParticipantInfo
                  query={infoQuery}
                  pin={pinOf(eventQuery.data)}
                />
              ) : undefined
            }
            // An address the organizer made public is for everyone; the
            // contacts still wait for a seat. A hidden one shows only its area
            // (ADR-0033).
            publicPlace={
              hasInfoRight ? undefined : eventQuery.data.location ? (
                <EventPlace
                  location={eventQuery.data.location}
                  pin={pinOf(eventQuery.data)}
                />
              ) : eventQuery.data.approximateRadiusM &&
                eventQuery.data.latitude !== null &&
                eventQuery.data.longitude !== null ? (
                <EventApproximatePlace
                  latitude={eventQuery.data.latitude}
                  longitude={eventQuery.data.longitude}
                  radiusM={eventQuery.data.approximateRadiusM}
                  pin={pinOf(eventQuery.data)}
                />
              ) : undefined
            }
            noticeboard={
              user ? (
                <EventNoticeboard
                  eventId={eventId}
                  userId={user.id}
                  ownView={ownView}
                  isHidden={isHidden}
                />
              ) : undefined
            }
            ownRequest={
              isHidden || !ownView ? undefined : (
                <OwnSeatPanel
                  eventId={eventId}
                  view={ownView}
                  approvalMode={eventQuery.data.approvalMode}
                  myRequest={myRequestQuery.data}
                  joinAction={joinAction}
                  onSheetStep={setSheetStep}
                  onChange={isGoneOnceLeft ? undefined : refreshAfterRequest}
                  onLeft={isGoneOnceLeft ? () => void leaveForGood() : undefined}
                />
              )
            }
          />
        )}
        {eventQuery.data && !isHidden ? (
          <SimilarEvents
            eventId={eventId}
            viewerId={user?.id ?? null}
            invite={invite}
            activityLabel={(activity) => activityName(t, activity)}
          />
        ) : null}
        {user && eventQuery.data ? (
          <ParticipationRequestSheet
            eventId={eventId}
            invite={invite}
            event={{
              title: eventQuery.data.title,
              day: eventDate(t, eventQuery.data.startAt, new Date(), i18n.language),
              time: eventClock(t, eventQuery.data.startAt, new Date(), i18n.language),
              place: eventPlaceAndLevel(t, eventQuery.data),
              taken: eventQuery.data.takenCount,
              min: eventQuery.data.minParticipants,
              max: eventQuery.data.maxParticipants,
            }}
            // What the server says the organizer will see; the session's own
            // fields stand in while it loads or when it failed.
            applicant={
              myRequestQuery.data?.applicant ?? {
                name: user.name,
                image: null,
                bio: null,
                hasVerifiedEmail: user.emailVerified,
              }
            }
            approvalMode={eventQuery.data.approvalMode}
            willBeSubstitute={willBeSubstitute}
            step={sheetStep}
            onStepChange={setSheetStep}
            onChange={isLeavingForGood ? undefined : refreshAfterRequest}
            onSeatTaken={() => announceHeadStartSeat(t, headStartUntil)}
            onLeft={isLeavingForGood ? () => void leaveForGood() : undefined}
            gearPrompt={gearOffer ? <GearPrompt {...gearOffer} /> : undefined}
          />
        ) : null}
      </AppShell>
    </>
  )
}
