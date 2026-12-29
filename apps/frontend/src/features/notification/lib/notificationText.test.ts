import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"

import type { Notification } from "@/features/notification/api/notificationSchemas"
import { notificationTarget, notificationText } from "@/features/notification/lib/notificationText"

const aNotification = (overrides: Partial<Notification> = {}): Notification => ({
  id: "n1",
  type: "NEW_REQUESTS",
  createdAt: new Date("2030-01-01T12:00:00Z"),
  readAt: null,
  actor: { id: "u2", name: "Honza_K" },
  event: { id: "e1", title: "Čtvrteční florbal" },
  group: null,
  friendRequest: null,
  decision: null,
  asSubstitute: false,
  message: null,
  changes: [],
  reason: null,
  reminder: null,
  ratingPrompt: null,
  premiumUntil: null,
  othersToldAt: null,
  ...overrides,
})

const inGroup = (overrides: Partial<Notification> = {}): Notification =>
  aNotification({ event: null, group: { id: "g1", name: "Florbalisté" }, ...overrides })

describe("notificationText", () => {
  it.each([
    [
      "a request to join an event",
      aNotification(),
      "Honza_K žádá o účast na akci Čtvrteční florbal",
    ],
    ["a request to join a group", inGroup(), "Honza_K žádá o členství ve skupině Florbalisté"],
    [
      "an invitation to a group",
      inGroup({ type: "GROUP_INVITATION" }),
      "Honza_K vás zve do skupiny Florbalisté",
    ],
    [
      "an approved request",
      aNotification({ type: "REQUEST_DECIDED", decision: "APPROVED" }),
      "Tvoje žádost o účast na akci Čtvrteční florbal byla schválena",
    ],
    [
      "an approval that made a substitute",
      aNotification({ type: "REQUEST_DECIDED", decision: "APPROVED", asSubstitute: true }),
      "Tvoje žádost o účast na akci Čtvrteční florbal byla schválena. Akce je plná, jsi náhradník",
    ],
    [
      "a seat given to the substitute",
      aNotification({ type: "SUBSTITUTE_PROMOTED" }),
      "Uvolnilo se místo na akci Čtvrteční florbal a je tvoje",
    ],
    [
      "a substitute who took a seat, to the organizers",
      aNotification({ type: "SUBSTITUTE_TOOK_SEAT" }),
      "Náhradník Honza_K dostal uvolněné místo na akci Čtvrteční florbal",
    ],
    [
      "a rejected membership",
      inGroup({ type: "REQUEST_DECIDED", decision: "REJECTED" }),
      "Tvoje žádost o členství ve skupině Florbalisté byla zamítnuta",
    ],
    [
      "a moved time",
      aNotification({ type: "EVENT_CHANGED", changes: ["TIME"] }),
      "Akce Čtvrteční florbal má nový čas",
    ],
    [
      "a moved time and place",
      aNotification({ type: "EVENT_CHANGED", changes: ["TIME", "PLACE"] }),
      "Akce Čtvrteční florbal má nový čas i místo",
    ],
    [
      "a promoted event",
      aNotification({ type: "EVENT_PROMOTED" }),
      "Propagovaná akce: Čtvrteční florbal by tě mohla zajímat",
    ],
    [
      "a message from the organizer",
      aNotification({ type: "EVENT_MESSAGE", message: "Vezměte si sálovky." }),
      "Honza_K posílá zprávu účastníkům akce Čtvrteční florbal",
    ],
    [
      "a cancelled event",
      aNotification({ type: "EVENT_CANCELLED" }),
      "Akce Čtvrteční florbal byla zrušena",
    ],
    [
      "a participant who cancelled",
      aNotification({ type: "PARTICIPANT_CANCELLED", message: "Onemocněl jsem." }),
      "Honza_K zrušil(a) svoji účast na akci Čtvrteční florbal",
    ],
    [
      "an event hidden from its participant",
      aNotification({ type: "EVENT_HIDDEN", actor: null }),
      "Akce Čtvrteční florbal byla odstraněna správcem",
    ],
    [
      "an event hidden from its organizer",
      aNotification({ type: "EVENT_HIDDEN", actor: null, reason: "Nabízí placené služby." }),
      "Správce skryl tvoji akci Čtvrteční florbal",
    ],
    [
      "an event brought back",
      aNotification({ type: "EVENT_RESTORED", actor: null }),
      "Akce Čtvrteční florbal je zpět",
    ],
    [
      "a report dealt with, naming neither the target nor the outcome",
      aNotification({ type: "REPORT_RESOLVED", actor: null, event: null }),
      "Tvoje nahlášení jsme vyřídili. Děkujeme, že pomáháš udržet HobbyHub bezpečný.",
    ],
    [
      "a free seat on a watched event, naming nobody",
      aNotification({ type: "SPOT_AVAILABLE", actor: null }),
      "Na akci Čtvrteční florbal se uvolnilo místo",
    ],
    [
      "a type without words of its own",
      aNotification({ type: "CONFIRMATION_PROMPT" }),
      "Novinka k Čtvrteční florbal",
    ],
  ])("says %s in Czech", (_, notification, expected) => {
    expect(notificationText(i18n.t, notification)).toBe(expected)
  })

  it("says when the others hear about a free seat, while the head start lasts", () => {
    const notification = aNotification({
      type: "SPOT_AVAILABLE",
      actor: null,
      othersToldAt: new Date(2030, 0, 15, 18, 45),
    })

    expect(notificationText(i18n.t, notification, { now: new Date(2030, 0, 15, 18, 30) })).toBe(
      "Na akci Čtvrteční florbal se uvolnilo místo. Víte to jako první. Ostatním dáme vědět v 18:45.",
    )
    expect(notificationText(i18n.t, notification, { now: new Date(2030, 0, 15, 18, 45) })).toBe(
      "Na akci Čtvrteční florbal se uvolnilo místo",
    )
  })

  it("stands in for a deleted author", () => {
    expect(notificationText(i18n.t, aNotification({ actor: null }))).toBe(
      "Někdo žádá o účast na akci Čtvrteční florbal",
    )
  })

  // The day and time as the reader sees them now, in local time.
  describe("a reminder before the start", () => {
    const startsAt = new Date(2030, 0, 2, 18, 0)
    const dayBefore = new Date(2030, 0, 1, 18, 5)
    const sameDay = new Date(2030, 0, 2, 16, 5)
    const occupancy = { occupiedSpots: 7, maxParticipants: 12, missingToMinimum: 0 }
    const reminderOf = (
      type: "EVENT_REMINDER" | "HOSTED_EVENT_REMINDER",
      overrides: Partial<NonNullable<Notification["reminder"]>> = {},
    ) =>
      aNotification({
        type,
        actor: null,
        reminder: {
          kind: "DAY",
          startsAt,
          occupancy: type === "HOSTED_EVENT_REMINDER" ? occupancy : null,
          ...overrides,
        },
      })

    it.each([
      ["a day before", dayBefore, "Akce Čtvrteční florbal začíná zítra v 18:00"],
      ["on the day", sameDay, "Akce Čtvrteční florbal začíná dnes v 18:00"],
      [
        "once it started",
        new Date(2030, 0, 3, 9, 0),
        "Akce Čtvrteční florbal začala včera v 18:00",
      ],
    ])("tells a participant %s", (_, now, expected) => {
      expect(notificationText(i18n.t, reminderOf("EVENT_REMINDER"), { now })).toBe(expected)
    })

    it("names the day further off", () => {
      expect(
        notificationText(i18n.t, reminderOf("EVENT_REMINDER"), { now: new Date(2029, 11, 30, 9) }),
      ).toBe("Akce Čtvrteční florbal začíná st 2. 1. v 18:00")
    })

    it("tells an organizer how full it is", () => {
      expect(
        notificationText(i18n.t, reminderOf("HOSTED_EVENT_REMINDER"), { now: dayBefore }),
      ).toBe("Tvoje akce Čtvrteční florbal začíná zítra v 18:00, obsazeno 7 z 12")
    })

    it.each([
      [1, "chybí 1 účastník"],
      [3, "chybí 3 účastníci"],
      [5, "chybí 5 účastníků"],
    ])("tells an organizer %i missing to the minimum", (missing, expected) => {
      const notification = reminderOf("HOSTED_EVENT_REMINDER", {
        occupancy: { ...occupancy, missingToMinimum: missing },
      })
      expect(notificationText(i18n.t, notification, { now: sameDay })).toBe(
        `Tvoje akce Čtvrteční florbal začíná dnes v 18:00, obsazeno 7 z 12, do minima ${expected}`,
      )
    })

    it("leaves the numbers out once it started", () => {
      expect(
        notificationText(i18n.t, reminderOf("HOSTED_EVENT_REMINDER"), {
          now: new Date(2030, 0, 2, 19, 0),
        }),
      ).toBe("Tvoje akce Čtvrteční florbal začala dnes v 18:00")
    })

    it("follows the language", async () => {
      await i18n.changeLanguage("en")
      expect(
        notificationText(i18n.t, reminderOf("EVENT_REMINDER"), { now: dayBefore, locale: "en" }),
      ).toMatch(/^Čtvrteční florbal starts tomorrow at 0?6:00\sPM$/)
      await i18n.changeLanguage("cs")
    })
  })

  it("follows the language", async () => {
    await i18n.changeLanguage("en")
    expect(notificationText(i18n.t, aNotification({ type: "EVENT_CANCELLED" }))).toBe(
      "The event Čtvrteční florbal was cancelled",
    )
    await i18n.changeLanguage("cs")
  })
})

// The calls to rate an event, with until when.
describe("rating prompts", () => {
  const deadline = new Date(2030, 0, 9, 20, 0)
  const promptOf = (type: "RATING_PROMPT" | "HOSTED_RATING_PROMPT", kind: "FIRST" | "LAST_CALL") =>
    aNotification({ type, actor: null, ratingPrompt: { kind, deadline } })

  it.each([
    [
      "RATING_PROMPT",
      "FIRST",
      "Jak se ti líbila akce Čtvrteční florbal? Ohodnoť organizátora, můžeš do zítra v 20:00",
    ],
    [
      "RATING_PROMPT",
      "LAST_CALL",
      "Poslední den na ohodnocení organizátora akce Čtvrteční florbal, můžeš do zítra v 20:00",
    ],
    [
      "HOSTED_RATING_PROMPT",
      "FIRST",
      "Ohodnoť účastníky své akce Čtvrteční florbal, můžeš do zítra v 20:00",
    ],
    [
      "HOSTED_RATING_PROMPT",
      "LAST_CALL",
      "Poslední den na ohodnocení účastníků akce Čtvrteční florbal, můžeš do zítra v 20:00",
    ],
  ] as const)("%s %s", (type, kind, expected) => {
    expect(
      notificationText(i18n.t, promptOf(type, kind), { now: new Date(2030, 0, 8, 12, 0) }),
    ).toBe(expected)
  })

  it.each(["RATING_PROMPT", "HOSTED_RATING_PROMPT"] as const)(
    "%s leads to the ratings of the event",
    (type) => {
      expect(notificationTarget(promptOf(type, "FIRST"))).toEqual({
        kind: "eventRatings",
        eventId: "e1",
      })
    },
  )
})

describe("notificationTarget", () => {
  it("sends the organizer to the requests of the event", () => {
    expect(notificationTarget(aNotification())).toEqual({ kind: "eventRequests", eventId: "e1" })
  })

  it("sends the admin to the requests of the group", () => {
    expect(notificationTarget(inGroup())).toEqual({ kind: "groupRequests", groupId: "g1" })
  })

  // The organizer goes to the event too, not to its requests.
  it.each([
    "REQUEST_DECIDED",
    "EVENT_CHANGED",
    "EVENT_CANCELLED",
    "PARTICIPANT_CANCELLED",
    // Where the free seat can be taken.
    "SPOT_AVAILABLE",
  ] as const)("sends the participant to the event for %s", (type) => {
    expect(notificationTarget(aNotification({ type }))).toEqual({ kind: "event", eventId: "e1" })
  })

  // The reporter has no page of their reports; there is nowhere to go.
  it("sends a participant to the event an organizer wrote about", () => {
    expect(notificationTarget(aNotification({ type: "EVENT_MESSAGE" }))).toEqual({
      kind: "event",
      eventId: "e1",
    })
  })

  it("leads a dealt-with report nowhere", () => {
    expect(
      notificationTarget(aNotification({ type: "REPORT_RESOLVED", actor: null, event: null })),
    ).toBeNull()
  })

  // The event no longer exists for them, only for its organizers.
  it("sends a participant of a hidden event to their own events", () => {
    expect(notificationTarget(aNotification({ type: "EVENT_HIDDEN" }))).toEqual({
      kind: "myEvents",
    })
  })

  it("sends the organizer of a hidden event to the event, where the reason is", () => {
    expect(
      notificationTarget(aNotification({ type: "EVENT_HIDDEN", reason: "Nabízí placené služby." })),
    ).toEqual({ kind: "event", eventId: "e1" })
    expect(notificationTarget(aNotification({ type: "EVENT_RESTORED" }))).toEqual({
      kind: "event",
      eventId: "e1",
    })
  })

  it("sends the organizers to the participants before the start", () => {
    expect(notificationTarget(aNotification({ type: "HOSTED_EVENT_REMINDER" }))).toEqual({
      kind: "eventParticipants",
      eventId: "e1",
    })
    expect(notificationTarget(aNotification({ type: "EVENT_REMINDER" }))).toEqual({
      kind: "event",
      eventId: "e1",
    })
  })

  it("sends the invited person to the group, where they answer", () => {
    expect(notificationTarget(inGroup({ type: "GROUP_INVITATION" }))).toEqual({
      kind: "group",
      groupId: "g1",
    })
  })

  it("sends the applicant to the group once decided", () => {
    expect(notificationTarget(inGroup({ type: "REQUEST_DECIDED" }))).toEqual({
      kind: "group",
      groupId: "g1",
    })
  })

  it("leads nowhere once the event is gone", () => {
    expect(notificationTarget(aNotification({ event: null }))).toBeNull()
  })
})

// A friend request and its acceptance are about a person, not an event.
describe("friend requests", () => {
  const aboutFriendship = (type: "FRIEND_REQUEST" | "FRIEND_REQUEST_ACCEPTED"): Notification =>
    aNotification({
      type,
      event: null,
      friendRequest: { id: "fr1", status: "PENDING" },
    })

  it.each([
    ["FRIEND_REQUEST", "Honza_K vás žádá o přátelství"],
    ["FRIEND_REQUEST_ACCEPTED", "Honza_K přijal(a) vaši žádost o přátelství"],
  ] as const)("says %s in a sentence", (type, text) => {
    expect(notificationText(i18n.t, aboutFriendship(type))).toBe(text)
  })

  it.each(["FRIEND_REQUEST", "FRIEND_REQUEST_ACCEPTED"] as const)(
    "sends %s to the profile of the other person",
    (type) => {
      expect(notificationTarget(aboutFriendship(type))).toEqual({ kind: "profile", userId: "u2" })
    },
  )
})

// ADR-0042: the recipient's own premium; never the amount nor the card.
describe("premium", () => {
  const aboutPremium = (type: Notification["type"], premiumUntil: Date | null) =>
    aNotification({ type, actor: null, event: null, premiumUntil })
  const until = new Date(2030, 1, 15, 12, 0)

  it.each([
    ["PREMIUM_PAID", "Zaplaceno. HobbyHub Premium máš do 15. února 2030."],
    ["PREMIUM_RENEWED", "Předplatné se obnovilo, HobbyHub Premium máš do 15. února 2030."],
    [
      "PREMIUM_RENEWAL_FAILED",
      "Platba za další měsíc HobbyHub Premium se nepovedla. Premium ti zůstane do 15. února 2030.",
    ],
    [
      "PREMIUM_ENDING",
      "HobbyHub Premium ti skončí 15. února 2030. Zrušení můžeš do té doby vzít zpět.",
    ],
  ] as const)("says until when premium runs for %s", (type, text) => {
    expect(notificationText(i18n.t, aboutPremium(type, until), { locale: "cs" })).toBe(text)
  })

  it("does without the date, and says nothing of the card", () => {
    expect(notificationText(i18n.t, aboutPremium("PREMIUM_RENEWED", null))).toBe(
      "Předplatné HobbyHub Premium se obnovilo.",
    )
    expect(notificationText(i18n.t, aboutPremium("PREMIUM_CARD_CHANGED", null))).toBe(
      "Karta pro platby za HobbyHub Premium se změnila.",
    )
  })

  it.each([
    "PREMIUM_PAID",
    "PREMIUM_RENEWED",
    "PREMIUM_RENEWAL_FAILED",
    "PREMIUM_ENDING",
    "PREMIUM_CARD_CHANGED",
  ] as const)("leads to the page of premium for %s", (type) => {
    expect(notificationTarget(aboutPremium(type, until))).toEqual({ kind: "premium" })
  })
})
