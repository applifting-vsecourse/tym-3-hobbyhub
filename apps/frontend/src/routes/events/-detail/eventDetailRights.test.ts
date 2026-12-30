import { describe, expect, it } from "vitest"

import type { EventInterestState } from "@/features/event-interest/api/eventInterestSchemas"
import type { OwnSeatView } from "@/features/participation-request/lib/joinPanel"

import {
  eventDetailRights,
  eventPremiumRights,
  freeSpotWatchOffer,
  interestOffer,
  type EventDetailRights,
  type EventForRights,
  type InterestViewer,
} from "./eventDetailRights"

const NOW = new Date("2026-12-11T12:00:00Z")
const HOUR = 60 * 60 * 1000
const ORGANIZER = "organizer"

const upcoming: EventForRights = {
  organizerId: ORGANIZER,
  status: "PUBLISHED",
  visibility: "PUBLIC",
  hiddenReason: null,
  startAt: new Date(NOW.getTime() + 24 * HOUR),
  endAt: new Date(NOW.getTime() + 26 * HOUR),
  takenCount: 3,
  minParticipants: 6,
  maxParticipants: 10,
  isTopped: false,
  isPromoted: false,
}
const running: EventForRights = {
  ...upcoming,
  startAt: new Date(NOW.getTime() - HOUR),
  endAt: new Date(NOW.getTime() + HOUR),
}
const over: EventForRights = {
  ...upcoming,
  startAt: new Date(NOW.getTime() - 3 * HOUR),
  endAt: new Date(NOW.getTime() - HOUR),
}
const hidden: EventForRights = { ...upcoming, hiddenReason: "Spam" }
const privateEvent: EventForRights = { ...upcoming, visibility: "PRIVATE" }
const groupOnly: EventForRights = { ...upcoming, visibility: "GROUP_ONLY" }

type Role = { userId: string | null; ownView: OwnSeatView | null }
const ROLES = {
  visitor: { userId: null, ownView: null },
  stranger: { userId: "stranger", ownView: null },
  applicant: { userId: "applicant", ownView: "pending" },
  participant: { userId: "participant", ownView: "approved" },
  mainOrganizer: { userId: ORGANIZER, ownView: "organizer" },
  coOrganizer: { userId: "co-organizer", ownView: "organizer" },
} satisfies Record<string, Role>

const rightsOf = (role: Role, event: EventForRights | undefined, isOwnViewKnown = true) =>
  eventDetailRights({ event, ...role, isOwnViewKnown: role.userId !== null && isOwnViewKnown }, NOW)

describe("eventDetailRights", () => {
  it("gives nobody anything while the event loads", () => {
    expect(rightsOf(ROLES.mainOrganizer, undefined)).toEqual({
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
    })
  })

  it.each([
    ["visitor", ROLES.visitor, false],
    ["signed-in stranger", ROLES.stranger, false],
    ["applicant", ROLES.applicant, false],
    ["participant", ROLES.participant, true],
    ["main organizer", ROLES.mainOrganizer, true],
    ["co-organizer", ROLES.coOrganizer, true],
  ])("gives the exact place and contacts to a %s: %s", (_, role, hasInfoRight) => {
    expect(rightsOf(role, upcoming).hasInfoRight).toBe(hasInfoRight)
    expect(rightsOf(role, running).hasInfoRight).toBe(hasInfoRight)
  })

  it("gives the exact place to nobody once the event is over, cancelled or hidden", () => {
    for (const event of [over, { ...upcoming, status: "CANCELLED" as const }, hidden]) {
      expect(rightsOf(ROLES.participant, event).hasInfoRight).toBe(false)
      expect(rightsOf(ROLES.mainOrganizer, event).hasInfoRight).toBe(false)
    }
  })

  it.each([
    ["visitor", ROLES.visitor, false],
    ["signed-in stranger", ROLES.stranger, true],
    ["applicant", ROLES.applicant, true],
    ["participant", ROLES.participant, true],
    ["main organizer", ROLES.mainOrganizer, false],
    ["co-organizer", ROLES.coOrganizer, false],
  ])("lets a %s report the event: %s", (_, role, canReport) => {
    expect(rightsOf(role, upcoming).canReport).toBe(canReport)
  })

  it("lets nobody report before their own request tells a co-organizer apart", () => {
    expect(rightsOf(ROLES.stranger, upcoming, false).canReport).toBe(false)
  })

  it("lets nobody report a hidden event", () => {
    expect(rightsOf(ROLES.stranger, hidden).canReport).toBe(false)
  })

  it.each([
    ["visitor", ROLES.visitor, false],
    ["signed-in stranger", ROLES.stranger, false],
    ["applicant", ROLES.applicant, false],
    ["participant", ROLES.participant, true],
    ["main organizer", ROLES.mainOrganizer, true],
    ["co-organizer", ROLES.coOrganizer, false],
  ])("asks a %s for the rating once the event is over: %s", (_, role, canHaveRating) => {
    expect(rightsOf(role, over).canHaveRating).toBe(canHaveRating)
    expect(rightsOf(role, { ...over, status: "FINISHED" }).canHaveRating).toBe(canHaveRating)
  })

  it("asks for no rating before the end, of a cancelled, private or hidden event", () => {
    for (const event of [
      running,
      { ...over, status: "CANCELLED" as const },
      { ...over, status: "NOT_HELD" as const },
      { ...over, visibility: "PRIVATE" as const },
      { ...over, hiddenReason: "Spam" },
    ]) {
      expect(rightsOf(ROLES.participant, event).canHaveRating).toBe(false)
      expect(rightsOf(ROLES.mainOrganizer, event).canHaveRating).toBe(false)
    }
  })

  it("tells the main organizer from a co-organizer", () => {
    expect(rightsOf(ROLES.mainOrganizer, upcoming).isMainOrganizer).toBe(true)
    expect(rightsOf(ROLES.coOrganizer, upcoming).isMainOrganizer).toBe(false)
  })

  const NO_ORGANIZER_ACTIONS = { isShown: false, canEdit: false, canCancel: false }

  it("lets the main organizer edit and cancel until the start", () => {
    expect(rightsOf(ROLES.mainOrganizer, upcoming).organizerActions).toEqual({
      isShown: true,
      canEdit: true,
      canCancel: true,
    })
  })

  // ADR-0005: a co-organizer edits, but only the main organizer cancels.
  it("lets a co-organizer edit but not cancel", () => {
    expect(rightsOf(ROLES.coOrganizer, upcoming).organizerActions).toEqual({
      isShown: true,
      canEdit: true,
      canCancel: false,
    })
  })

  // A hidden event can only be cancelled, so a co-organizer has nothing.
  it("lets the main organizer only cancel a hidden event", () => {
    expect(rightsOf(ROLES.mainOrganizer, hidden).organizerActions).toEqual({
      isShown: true,
      canEdit: false,
      canCancel: true,
    })
    expect(rightsOf(ROLES.coOrganizer, hidden).organizerActions).toEqual(NO_ORGANIZER_ACTIONS)
  })

  it.each([
    ["visitor", ROLES.visitor],
    ["signed-in stranger", ROLES.stranger],
    ["applicant", ROLES.applicant],
    ["participant", ROLES.participant],
  ])("gives a %s no organizer's tools", (_, role) => {
    expect(rightsOf(role, upcoming).organizerActions).toEqual(NO_ORGANIZER_ACTIONS)
  })

  it("gives no organizer's tools once the event started or was cancelled", () => {
    for (const role of [ROLES.mainOrganizer, ROLES.coOrganizer]) {
      expect(rightsOf(role, running).organizerActions).toEqual(NO_ORGANIZER_ACTIONS)
      expect(rightsOf(role, { ...upcoming, status: "CANCELLED" }).organizerActions).toEqual(
        NO_ORGANIZER_ACTIONS,
      )
    }
  })

  it("gives the invite link of a private event to its organizers until it ends", () => {
    expect(rightsOf(ROLES.mainOrganizer, privateEvent).canShareInvite).toBe(true)
    expect(rightsOf(ROLES.coOrganizer, { ...running, visibility: "PRIVATE" }).canShareInvite).toBe(
      true,
    )
    expect(rightsOf(ROLES.participant, privateEvent).canShareInvite).toBe(false)
    expect(rightsOf(ROLES.mainOrganizer, upcoming).canShareInvite).toBe(false)
    expect(rightsOf(ROLES.mainOrganizer, { ...over, visibility: "PRIVATE" }).canShareInvite).toBe(
      false,
    )
  })

  it("tops only a public event that is not hidden", () => {
    expect(rightsOf(ROLES.mainOrganizer, upcoming).isToppable).toBe(true)
    expect(rightsOf(ROLES.mainOrganizer, groupOnly).isToppable).toBe(false)
    expect(rightsOf(ROLES.mainOrganizer, privateEvent).isToppable).toBe(false)
    expect(rightsOf(ROLES.mainOrganizer, hidden).isToppable).toBe(false)
  })

  it("asks for one's own interest on a public or group event, signed in", () => {
    expect(rightsOf(ROLES.stranger, upcoming).hasInterestState).toBe(true)
    expect(rightsOf(ROLES.stranger, groupOnly).hasInterestState).toBe(true)
    expect(rightsOf(ROLES.visitor, upcoming).hasInterestState).toBe(false)
    expect(rightsOf(ROLES.stranger, privateEvent).hasInterestState).toBe(false)
    expect(rightsOf(ROLES.mainOrganizer, hidden).hasInterestState).toBe(false)
  })

  it("marks a hidden event for its organizer", () => {
    expect(rightsOf(ROLES.mainOrganizer, hidden)).toMatchObject({ isHidden: true })
    expect(rightsOf(ROLES.mainOrganizer, privateEvent)).toMatchObject({ isPrivate: true })
  })
})

describe("eventPremiumRights", () => {
  type PremiumState = { isPremium: boolean; teaserHiddenUntil: Date | null }
  const premium: PremiumState = { isPremium: true, teaserHiddenUntil: null }
  const free: PremiumState = { isPremium: false, teaserHiddenUntil: null }
  const premiumOf = (role: Role, event: EventForRights, subscription: typeof premium | undefined) =>
    eventPremiumRights(event, rightsOf(role, event), subscription, NOW)

  it("lets the main organizer with premium promote and top", () => {
    expect(premiumOf(ROLES.mainOrganizer, upcoming, premium)).toMatchObject({
      hasPremium: true,
      canPromote: true,
      canTop: true,
      canOfferPromotion: false,
      canOfferTopping: false,
      hasPromotionTeaser: false,
    })
  })

  it("offers premium to the main organizer without it, once that is known", () => {
    expect(premiumOf(ROLES.mainOrganizer, upcoming, free)).toMatchObject({
      canPromote: false,
      canTop: false,
      canOfferPromotion: true,
      canOfferTopping: true,
      hasPromotionTeaser: true,
    })
    expect(premiumOf(ROLES.mainOrganizer, upcoming, undefined)).toMatchObject({
      canOfferPromotion: false,
      canOfferTopping: false,
      hasPromotionTeaser: false,
    })
  })

  it.each([
    ["starts in three days", { startAt: new Date(NOW.getTime() + 72 * HOUR) }, true],
    ["starts later", { startAt: new Date(NOW.getTime() + 73 * HOUR) }, false],
    ["has as many people as it needs", { takenCount: 6 }, false],
    ["is missing one", { takenCount: 5 }, true],
    ["is cancelled", { status: "CANCELLED" as const }, false],
    ["has started", { startAt: new Date(NOW.getTime() - HOUR) }, false],
  ])("says that an event missing players %s: %j -> %s", (_name, override, isShown) => {
    const event = { ...upcoming, ...override, endAt: new Date(NOW.getTime() + 80 * HOUR) }
    expect(premiumOf(ROLES.mainOrganizer, event, free).hasPromotionTeaser).toBe(isShown)
    expect(premiumOf(ROLES.coOrganizer, event, free).hasPromotionTeaser).toBe(false)
  })

  it("keeps the teaser closed for the week it was closed", () => {
    const closed = { isPremium: false, teaserHiddenUntil: new Date(NOW.getTime() + HOUR) }
    const reopened = { isPremium: false, teaserHiddenUntil: new Date(NOW.getTime() - HOUR) }
    expect(premiumOf(ROLES.mainOrganizer, upcoming, closed).hasPromotionTeaser).toBe(false)
    expect(premiumOf(ROLES.mainOrganizer, upcoming, reopened).hasPromotionTeaser).toBe(true)
  })

  it("offers neither promotion nor topping of a private or hidden event", () => {
    for (const event of [privateEvent, hidden]) {
      expect(premiumOf(ROLES.mainOrganizer, event, free)).toMatchObject({
        canOfferPromotion: false,
        canOfferTopping: false,
      })
    }
    expect(premiumOf(ROLES.mainOrganizer, groupOnly, free)).toMatchObject({
      canOfferPromotion: true,
      canOfferTopping: false,
    })
  })

  it("gives premium tools to nobody but the main organizer", () => {
    for (const role of [ROLES.coOrganizer, ROLES.participant, ROLES.stranger, ROLES.visitor]) {
      const rights = premiumOf(role, { ...upcoming, isTopped: true }, free)
      expect(rights.canOfferPromotion || rights.canOfferTopping || rights.isCareBandShown).toBe(
        false,
      )
      expect(premiumOf(role, upcoming, premium)).toMatchObject({ canPromote: false, canTop: false })
    }
  })

  it("shows the care band to the main organizer of a topped or promoted event", () => {
    const topped = { ...upcoming, isTopped: true }
    const promoted = { ...upcoming, isPromoted: true }
    expect(premiumOf(ROLES.mainOrganizer, topped, free).isCareBandShown).toBe(true)
    expect(premiumOf(ROLES.mainOrganizer, promoted, premium).isCareBandShown).toBe(true)
    // The count of people reached needs premium.
    expect(premiumOf(ROLES.mainOrganizer, promoted, free).isCareBandShown).toBe(false)
    expect(premiumOf(ROLES.mainOrganizer, upcoming, premium).isCareBandShown).toBe(false)
    expect(
      premiumOf(ROLES.mainOrganizer, { ...topped, hiddenReason: "Spam" }, premium).isCareBandShown,
    ).toBe(false)
  })

  describe("the statistics and hosting the event again", () => {
    it("are for the main organizer, with premium or its offer, once that is known", () => {
      for (const subscription of [premium, free]) {
        expect(premiumOf(ROLES.mainOrganizer, over, subscription)).toMatchObject({
          hasStatistics: true,
          hasRepeat: true,
        })
      }
      expect(premiumOf(ROLES.mainOrganizer, over, undefined)).toMatchObject({
        hasStatistics: false,
        hasRepeat: false,
      })
    })

    it.each(["visitor", "stranger", "participant", "coOrganizer"] as const)(
      "are not for the %s",
      (role) => {
        expect(premiumOf(ROLES[role], over, premium)).toMatchObject({
          hasStatistics: false,
          hasRepeat: false,
        })
      },
    )

    it("repeats only an event that took place and can be hosted the same way", () => {
      const canRepeat = (event: EventForRights) =>
        premiumOf(ROLES.mainOrganizer, event, premium).hasRepeat

      expect(canRepeat({ ...over, visibility: "PRIVATE" })).toBe(true)
      expect(canRepeat(upcoming)).toBe(false)
      expect(canRepeat(running)).toBe(false)
      expect(canRepeat({ ...over, status: "CANCELLED" })).toBe(false)
      expect(canRepeat({ ...over, hiddenReason: "Spam" })).toBe(false)
      expect(canRepeat({ ...over, visibility: "GROUP_ONLY" })).toBe(false)
    })
  })
})

describe("interestOffer and freeSpotWatchOffer", () => {
  const state = (overrides: Partial<EventInterestState> = {}): EventInterestState => ({
    isSaved: false,
    violations: [],
    isWatching: false,
    watchViolations: [],
    headStartUntil: null,
    ...overrides,
  })
  const full: EventForRights = { ...upcoming, takenCount: 10 }
  const viewerOf = (
    role: Role,
    event: EventForRights | undefined,
    interest: EventInterestState | undefined,
    isSessionPending = false,
  ): InterestViewer => ({
    event,
    rights: rightsOf(role, event) satisfies EventDetailRights,
    userId: role.userId,
    isSessionPending,
    interest,
  })

  it("lets the signed-in save an event the server lets them save", () => {
    expect(interestOffer(viewerOf(ROLES.stranger, upcoming, state()), NOW)).toEqual({
      kind: "toggle",
      isOn: false,
    })
  })

  it("lets them take off an event saved earlier whatever happened to it since", () => {
    const saved = state({ isSaved: true, violations: ["EVENT_STARTED"] })
    expect(interestOffer(viewerOf(ROLES.stranger, running, saved), NOW)).toEqual({
      kind: "toggle",
      isOn: true,
    })
  })

  it("offers nothing the server refuses, nor before the own state loads", () => {
    const refused = state({ violations: ["IS_ORGANIZER"] })
    expect(interestOffer(viewerOf(ROLES.mainOrganizer, upcoming, refused), NOW)).toBeNull()
    expect(interestOffer(viewerOf(ROLES.stranger, upcoming, undefined), NOW)).toBeNull()
  })

  it("sends a visitor to sign in for an event that has not started", () => {
    expect(interestOffer(viewerOf(ROLES.visitor, upcoming, undefined), NOW)).toEqual({
      kind: "signIn",
    })
    expect(interestOffer(viewerOf(ROLES.visitor, running, undefined), NOW)).toBeNull()
    expect(
      interestOffer(viewerOf(ROLES.visitor, { ...upcoming, status: "CANCELLED" }, undefined), NOW),
    ).toBeNull()
    expect(interestOffer(viewerOf(ROLES.visitor, upcoming, undefined, true), NOW)).toBeNull()
  })

  it("offers neither on a private event, nor while the event loads", () => {
    for (const role of [ROLES.visitor, ROLES.stranger]) {
      expect(interestOffer(viewerOf(role, privateEvent, state()), NOW)).toBeNull()
      expect(
        freeSpotWatchOffer(viewerOf(role, { ...full, visibility: "PRIVATE" }, state()), NOW),
      ).toBeNull()
      expect(interestOffer(viewerOf(role, undefined, state()), NOW)).toBeNull()
      expect(freeSpotWatchOffer(viewerOf(role, undefined, state()), NOW)).toBeNull()
    }
    expect(
      freeSpotWatchOffer(
        viewerOf(ROLES.visitor, { ...full, visibility: "PRIVATE" }, undefined),
        NOW,
      ),
    ).toBeNull()
  })

  it("lets the signed-in watch a full event the server lets them watch", () => {
    expect(freeSpotWatchOffer(viewerOf(ROLES.stranger, full, state()), NOW)).toEqual({
      kind: "toggle",
      isOn: false,
    })
  })

  it("lets them stop watching once a seat freed up, but not for any other refusal", () => {
    const freedUp = state({ isWatching: true, watchViolations: ["EVENT_NOT_FULL"] })
    expect(freeSpotWatchOffer(viewerOf(ROLES.stranger, upcoming, freedUp), NOW)).toEqual({
      kind: "toggle",
      isOn: true,
    })
    const started = state({
      isWatching: true,
      watchViolations: ["EVENT_NOT_FULL", "EVENT_STARTED"],
    })
    expect(freeSpotWatchOffer(viewerOf(ROLES.stranger, running, started), NOW)).toBeNull()
    const notFull = state({ watchViolations: ["EVENT_NOT_FULL"] })
    expect(freeSpotWatchOffer(viewerOf(ROLES.stranger, upcoming, notFull), NOW)).toBeNull()
  })

  it("sends a visitor to sign in to watch a full event that has not started", () => {
    expect(freeSpotWatchOffer(viewerOf(ROLES.visitor, full, undefined), NOW)).toEqual({
      kind: "signIn",
    })
    expect(freeSpotWatchOffer(viewerOf(ROLES.visitor, upcoming, undefined), NOW)).toBeNull()
    expect(
      freeSpotWatchOffer(viewerOf(ROLES.visitor, { ...running, takenCount: 10 }, undefined), NOW),
    ).toBeNull()
    expect(freeSpotWatchOffer(viewerOf(ROLES.visitor, full, undefined, true), NOW)).toBeNull()
  })
})
