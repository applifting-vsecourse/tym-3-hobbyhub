import type { EventListItem } from "@/features/event/api/eventSchemas"
import type {
  PastEvent,
  Reminder,
  SavedEvent,
  UpcomingEvent,
} from "@/features/event/api/myEventsSchemas"

// What the tests of "Moje akce" build their lists from: a Thursday morning, and
// an event the same evening with seven of ten seats taken, eight needed.

export const NOW = new Date(2026, 9, 22, 8, 0)

export const anEvent = (overrides: Partial<EventListItem> = {}): EventListItem => ({
  id: "e1",
  title: "Čtvrteční florbal",
  imageUrl: null,
  startAt: new Date(2026, 9, 22, 19, 0),
  endAt: new Date(2026, 9, 22, 21, 0),
  venueType: "PLACE",
  isAddressPublic: true,
  placeName: "ZŠ Kobylisy",
  district: "Praha 8",
  city: "Praha",
  level: null,
  latitude: null,
  longitude: null,
  approximateRadiusM: null,
  distanceKm: null,
  activity: { id: "a1", name: "Florbal", icon: "florbal" },
  minParticipants: 8,
  maxParticipants: 10,
  takenCount: 7,
  organizerName: "Jana Nováková",
  group: null,
  contributionAmount: null,
  isPromoted: false,
  isTopped: false,
  ...overrides,
})

export const anUpcoming = (
  event: Partial<EventListItem> = {},
  overrides: Partial<Omit<UpcomingEvent, "event">> = {},
): UpcomingEvent => ({
  status: "APPROVED",
  event: anEvent(event),
  isHidden: false,
  isPrivate: false,
  isGroupOnly: false,
  pendingRequestCount: 0,
  needsPeople: false,
  canBoost: false,
  ...overrides,
})

/** A month before `NOW` unless a test says otherwise. */
export const aPast = (
  event: Partial<EventListItem> = {},
  overrides: Partial<Omit<PastEvent, "event">> = {},
): PastEvent => ({
  isHost: false,
  status: "APPROVED",
  event: anEvent({
    startAt: new Date(2026, 8, 22, 19, 0),
    endAt: new Date(2026, 8, 22, 21, 0),
    ...event,
  }),
  isEventCancelled: false,
  isHidden: false,
  isPrivate: false,
  canRateOrganizer: false,
  participantsToRate: 0,
  ...overrides,
})

export const aSaved = (overrides: Partial<SavedEvent> = {}): SavedEvent => ({
  ...anEvent(),
  watchesFreeSpot: false,
  hasFreedSpot: false,
  canWatchFreeSpot: false,
  ...overrides,
})

export const aReminder = (kind: Reminder["kind"], overrides: Partial<Reminder> = {}): Reminder => ({
  kind,
  count: 1,
  event: anEvent(),
  isPrivate: false,
  isGroupOnly: false,
  canBoost: false,
  ...overrides,
})
