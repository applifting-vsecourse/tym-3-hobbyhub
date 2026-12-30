import { missingCount } from "@/components/hobbyhub/seats/capacity"

import type { EventInterestState } from "@/features/event-interest/api/eventInterestSchemas"
import type { EventDetail } from "@/features/event/api/eventSchemas"
import {
  organizerActionsOf,
  type OrganizerActionsAccess,
} from "@/features/event/lib/organizerActions"
import type { OwnSeatView } from "@/features/participation-request/lib/joinPanel"
import type { Subscription } from "@/features/premium/api/premiumSchemas"
import { arePremiumOffersHidden } from "@/features/premium/lib/premiumOffers"

/** What of the event the rules read. */
export type EventForRights = Pick<
  EventDetail,
  | "organizerId"
  | "status"
  | "visibility"
  | "hiddenReason"
  | "startAt"
  | "endAt"
  | "takenCount"
  | "minParticipants"
  | "maxParticipants"
  | "isTopped"
  | "isPromoted"
>

export type EventDetailViewer = {
  /** Undefined while the detail loads: nobody may do anything yet. */
  event: EventForRights | undefined
  /** Null for a visitor. */
  userId: string | null
  /** The person's own place in the event, from their own request. */
  ownView: OwnSeatView | null
  /** Their own request has loaded: only it tells a co-organizer apart. */
  isOwnViewKnown: boolean
}

/**
 * Who may see and do what on the event detail, from the person's role
 * (docs/visibility-matrix/README.md, "Akce"). The server decides again; this
 * only keeps the page from offering what it would refuse.
 */
export type EventDetailRights = {
  /**
   * Hidden by an administrator; only its organizers get it at all, and
   * it is not run until it is back: no seats, no requests, no contacts.
   */
  isHidden: boolean
  /** Not saved, not watched, not rated; shared by its organizers only. */
  isPrivate: boolean
  isMainOrganizer: boolean
  /** The exact place and the contacts, while the event is on. */
  hasInfoRight: boolean
  /** Anyone signed in who does not organize it. */
  canReport: boolean
  /** Someone who had a seat, or the main organizer, once it is over. */
  canHaveRating: boolean
  /**
   * ADR-0005: the organizer's tools until the start. Any of the
   * organizers edits (not a hidden event), only the main one cancels.
   */
  organizerActions: OrganizerActionsAccess
  /** The invite link of a private event, for any of its organizers until it ends. */
  canShareInvite: boolean
  /** An event the public list can show. */
  isToppable: boolean
  /** The person's own "Zajímá mě" and watching may be asked for. */
  hasInterestState: boolean
}

const NO_RIGHTS: EventDetailRights = {
  isHidden: false,
  isPrivate: false,
  isMainOrganizer: false,
  hasInfoRight: false,
  canReport: false,
  canHaveRating: false,
  organizerActions: { isShown: false, canEdit: false, canCancel: false },
  canShareInvite: false,
  isToppable: false,
  hasInterestState: false,
}

export function eventDetailRights(
  { event, userId, ownView, isOwnViewKnown }: EventDetailViewer,
  now: Date,
): EventDetailRights {
  if (!event) return NO_RIGHTS
  const isSignedIn = userId !== null
  const isHidden = event.hiddenReason != null
  const isPrivate = event.visibility === "PRIVATE"
  const isMainOrganizer = isSignedIn && userId === event.organizerId
  const isOrganizer = ownView === "organizer"
  const hasSeat = ownView === "approved"
  return {
    isHidden,
    isPrivate,
    isMainOrganizer,
    hasInfoRight:
      !isHidden &&
      isSignedIn &&
      (hasSeat || isOrganizer) &&
      event.status === "PUBLISHED" &&
      event.endAt > now,
    // Wait for their own request: it is what tells a co-organizer apart.
    canReport: isSignedIn && !isHidden && !isMainOrganizer && isOwnViewKnown && !isOrganizer,
    canHaveRating:
      !isHidden &&
      !isPrivate &&
      isSignedIn &&
      (hasSeat || isMainOrganizer) &&
      (event.status === "PUBLISHED" || event.status === "FINISHED") &&
      event.endAt <= now,
    organizerActions: organizerActionsOf({ event, isMainOrganizer, isOrganizer, now }),
    canShareInvite: isPrivate && isSignedIn && isOrganizer && event.endAt > now,
    isToppable: !isHidden && event.visibility === "PUBLIC",
    hasInterestState: isSignedIn && !isHidden && !isPrivate,
  }
}

// Later there is little time to get people, earlier they may still come by themselves.
const MISSING_PLAYERS_WITHIN_MS = 3 * 24 * 60 * 60 * 1000

/** The event starts within three days and has fewer people than it needs. */
const isSoonMissingPlayers = (event: EventForRights, now: Date) =>
  event.startAt.getTime() - now.getTime() <= MISSING_PLAYERS_WITHIN_MS &&
  missingCount({ taken: event.takenCount, min: event.minParticipants }) > 0

/** What premium lets the main organizer do on the event. */
export type EventPremiumRights = {
  hasPremium: boolean
  /** Promote the event to people around. */
  canPromote: boolean
  /** The promote button offers premium instead; only once it is known to be missing. */
  canOfferPromotion: boolean
  /**
   * ADR-0055: the notice under the roster that the event starts soon and is
   * missing players, unless the offers of premium were closed this week.
   */
  hasPromotionTeaser: boolean
  canTop: boolean
  /** The top button offers premium instead. */
  canOfferTopping: boolean
  /** What premium did for the event, instead of the badge everyone else sees. */
  isCareBandShown: boolean
  /** The statistics, or their offer; only once it is known which of the two. */
  hasStatistics: boolean
  /** Host an event that is over again, or the offer of it. */
  hasRepeat: boolean
}

/**
 * The premium tools, from the rights and the main organizer's subscription,
 * which may be loaded for anyone signed in (the ads ask for it too). Undefined
 * while it is not known: nothing is offered, so a member never sees the offer
 * flash by.
 */
export function eventPremiumRights(
  event: EventForRights | undefined,
  rights: EventDetailRights,
  subscription: Pick<Subscription, "isPremium" | "teaserHiddenUntil"> | undefined,
  now: Date,
): EventPremiumRights {
  const { isMainOrganizer, isHidden, isPrivate, isToppable, organizerActions } = rights
  const hasPremium = subscription?.isPremium ?? false
  const isPremiumMissing = subscription !== undefined && !hasPremium
  const canOfferPromotion = isMainOrganizer && isPremiumMissing && !isPrivate && !isHidden
  return {
    hasPremium,
    canPromote: isMainOrganizer && hasPremium,
    canOfferPromotion,
    hasPromotionTeaser:
      canOfferPromotion &&
      organizerActions.isShown &&
      event !== undefined &&
      isSoonMissingPlayers(event, now) &&
      !arePremiumOffersHidden(subscription, now),
    canTop: isMainOrganizer && isToppable && hasPremium,
    canOfferTopping: isMainOrganizer && isToppable && isPremiumMissing,
    isCareBandShown:
      isMainOrganizer &&
      event !== undefined &&
      !isHidden &&
      (event.isTopped || (event.isPromoted && hasPremium)),
    hasStatistics: isMainOrganizer && subscription !== undefined,
    // One that took place: a cancelled or hidden event is not a model for the
    // next one. Nor a group-only one: a new event cannot be that, so its place
    // would come out in public.
    hasRepeat:
      isMainOrganizer &&
      subscription !== undefined &&
      event !== undefined &&
      !isHidden &&
      event.visibility !== "GROUP_ONLY" &&
      (event.status === "PUBLISHED" || event.status === "FINISHED") &&
      event.endAt <= now,
  }
}

/**
 * A two-state button of the person's own: `toggle` switches it as it is now
 * (`isOn`), `signIn` sends a visitor to sign in and back. Null: not offered.
 */
export type ToggleOffer = { kind: "toggle"; isOn: boolean } | { kind: "signIn" } | null

export type InterestViewer = {
  event: EventForRights | undefined
  rights: EventDetailRights
  /** Null for a visitor. */
  userId: string | null
  /** A visitor is not told to sign in before the session is known. */
  isSessionPending: boolean
  /** The signed-in person's own state; undefined until it loads. */
  interest: EventInterestState | undefined
}

/** A visitor is sent to sign in only for an event that has not started. */
const isUpcoming = (event: EventForRights, now: Date) =>
  event.status === "PUBLISHED" && event.startAt > now

/**
 * "Zajímá mě", offered while the event may still be saved (published,
 * not started, not one's own, as the server says), and to take off an event
 * saved earlier whatever happened to it since.
 */
export function interestOffer(
  { event, rights, userId, isSessionPending, interest }: InterestViewer,
  now: Date,
): ToggleOffer {
  if (!event || rights.isPrivate) return null
  if (userId !== null) {
    if (!interest) return null
    const isOffered = interest.isSaved || interest.violations.length === 0
    return isOffered ? { kind: "toggle", isOn: interest.isSaved } : null
  }
  if (isSessionPending || !isUpcoming(event, now)) return null
  return { kind: "signIn" }
}

/**
 * "Hlídat volné místo", offered on a full event while being full is the
 * one thing keeping the person from asking to join (as the server says), and
 * to switch off while they watch, even once a seat freed up.
 */
export function freeSpotWatchOffer(
  { event, rights, userId, isSessionPending, interest }: InterestViewer,
  now: Date,
): ToggleOffer {
  if (!event || rights.isPrivate) return null
  if (userId !== null) {
    if (!interest) return null
    const { watchViolations, isWatching } = interest
    const canStart = watchViolations.length === 0
    const canStop =
      isWatching && watchViolations.every((violation) => violation === "EVENT_NOT_FULL")
    return canStart || canStop ? { kind: "toggle", isOn: isWatching } : null
  }
  const isFull = event.takenCount >= event.maxParticipants
  if (isSessionPending || !isUpcoming(event, now) || !isFull) return null
  return { kind: "signIn" }
}
