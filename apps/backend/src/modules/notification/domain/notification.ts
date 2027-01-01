// ADR-0015: a notification is one record of "something happened that
// concerns you". It stores the type and the data, never the text: the client
// puts the sentence together in the reader's language from the type, the
// linked rows (who did it, which event or group) and the small payload.

export const NOTIFICATION_LIST_DEFAULT_LIMIT = 20;
export const NOTIFICATION_LIST_MAX_LIMIT = 50;

// The same values as the `notification_type` enum. They double as the
// categories a user can switch off for e-mail; the bell ignores that, except
// for EVENT_PROMOTED: a promotion does not pick who switched it off (ADR-0060).
export const NOTIFICATION_TYPES = [
  'NEW_REQUESTS',
  'PARTICIPANT_CANCELLED',
  'REQUEST_DECIDED',
  'CONFIRMATION_PROMPT',
  'SPOT_AVAILABLE',
  'GROUP_INVITATION',
  'EVENT_BOARD',
  'ONBOARDING_SERIES',
  'MONTHLY_RECOMMENDATION',
  'EVENT_CHANGED',
  'EVENT_CANCELLED',
  'EVENT_HIDDEN',
  'EVENT_RESTORED',
  'REPORT_RESOLVED',
  'EVENT_REMINDER',
  'HOSTED_EVENT_REMINDER',
  'RATING_PROMPT',
  'HOSTED_RATING_PROMPT',
  'FRIEND_REQUEST',
  'FRIEND_REQUEST_ACCEPTED',
  'EVENT_PROMOTED',
  // ADR-0042: the recipient's own premium.
  'PREMIUM_PAID',
  'PREMIUM_RENEWED',
  'PREMIUM_RENEWAL_FAILED',
  'PREMIUM_ENDING',
  'PREMIUM_CARD_CHANGED',
  'PARTNER_MATCH',
  // ADR-0040: an organizer wrote to the approved participants.
  'EVENT_MESSAGE',
  // ADR-0051: a substitute moved up to a free seat; to them, and to the
  // organizers.
  'SUBSTITUTE_PROMOTED',
  'SUBSTITUTE_TOOK_SEAT',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

// What the notification page filters by. Every type belongs to exactly
// one kind; only the server knows which, the client sends the kind.
export const NOTIFICATION_KINDS = [
  'requests',
  'events',
  'groups',
  'other',
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATION_TYPES_BY_KIND = {
  requests: [
    'NEW_REQUESTS',
    'REQUEST_DECIDED',
    'PARTICIPANT_CANCELLED',
    'CONFIRMATION_PROMPT',
    'SPOT_AVAILABLE',
    // A friend request and its acceptance are requests too.
    'FRIEND_REQUEST',
    'FRIEND_REQUEST_ACCEPTED',
    // Both chose "Chci hrát spolu" and are friends now.
    'PARTNER_MATCH',
    // A seat came to a substitute.
    'SUBSTITUTE_PROMOTED',
    'SUBSTITUTE_TOOK_SEAT',
  ],
  events: [
    'EVENT_CHANGED',
    'EVENT_CANCELLED',
    'EVENT_HIDDEN',
    'EVENT_RESTORED',
    'EVENT_BOARD',
    'EVENT_REMINDER',
    'HOSTED_EVENT_REMINDER',
    'RATING_PROMPT',
    'HOSTED_RATING_PROMPT',
    // A paid invitation to an event the person may like.
    'EVENT_PROMOTED',
    // An organizer wrote to the participants.
    'EVENT_MESSAGE',
  ],
  groups: ['GROUP_INVITATION'],
  other: [
    'ONBOARDING_SERIES',
    'MONTHLY_RECOMMENDATION',
    'REPORT_RESOLVED',
    // The recipient's own premium.
    'PREMIUM_PAID',
    'PREMIUM_RENEWED',
    'PREMIUM_RENEWAL_FAILED',
    'PREMIUM_ENDING',
    'PREMIUM_CARD_CHANGED',
  ],
} as const satisfies Record<NotificationKind, readonly NotificationType[]>;

export const notificationTypesOf = (
  kind: NotificationKind,
): readonly NotificationType[] => NOTIFICATION_TYPES_BY_KIND[kind];

// Which of the recipient's notifications a page of the list holds. Without
// `read` both the read and the unread ones, without `kind` every type.
export type NotificationFilter = {
  read?: boolean;
  kind?: NotificationKind;
};

export const DECISIONS = ['APPROVED', 'REJECTED'] as const;
export type Decision = (typeof DECISIONS)[number];

// What an edit of an event changed that its participants care about.
export const EVENT_CHANGES = ['TIME', 'PLACE'] as const;
export type EventChange = (typeof EVENT_CHANGES)[number];

// ADR-0021: which reminder before the start: 24 hours, or 2 hours. The
// same values as the `event_reminder_kind` enum.
export const EVENT_REMINDERS = ['DAY', 'TWO_HOURS'] as const;
export type EventReminderKind = (typeof EVENT_REMINDERS)[number];

// HOSTED_EVENT_REMINDER: how full the event was when the reminder went out.
export type ReminderOccupancy = {
  occupiedSpots: number;
  maxParticipants: number;
  missingToMinimum: number;
};

// ADR-0027: which call to rate an event: FIRST two hours after its end,
// LAST_CALL on the last day of the rating period. The same values as the
// `rating_prompt_kind` enum.
export const RATING_PROMPTS = ['FIRST', 'LAST_CALL'] as const;
export type RatingPromptKind = (typeof RATING_PROMPTS)[number];

// What the text needs besides the linked rows. Every field is optional; which
// ones a type carries is written next to each `notify…` method of the service.
export type NotificationPayload = {
  // REQUEST_DECIDED
  decision?: Decision;
  // REQUEST_DECIDED, APPROVED: the event was full, so the approval made the
  // applicant a substitute (ADR-0051).
  asSubstitute?: boolean;
  // REQUEST_DECIDED: the organizer's or the admins' words, if any.
  // PARTICIPANT_CANCELLED: the participant's words, always there.
  // EVENT_MESSAGE: the organizer's message to the participants.
  message?: string;
  // EVENT_CHANGED
  changes?: EventChange[];
  // EVENT_HIDDEN, to the organizers only: why the administrator hid it
  // (ADR-0022). Everyone else learns only that it is gone.
  reason?: string;
  // EVENT_REMINDER, HOSTED_EVENT_REMINDER
  reminder?: EventReminderKind;
  // EVENT_REMINDER, HOSTED_EVENT_REMINDER: the start the reminder was for, an
  // ISO date (JSON has no dates). EVENT_PROMOTED: the start the invitation
  // was for.
  startsAt?: string;
  // HOSTED_EVENT_REMINDER
  occupancy?: ReminderOccupancy;
  // RATING_PROMPT, HOSTED_RATING_PROMPT
  prompt?: RatingPromptKind;
  // RATING_PROMPT, HOSTED_RATING_PROMPT: the last moment to rate, an ISO date.
  deadline?: string;
  // EVENT_PROMOTED, for its e-mail only: what is played and in which city;
  // null for an online event. Never more of the address (ADR-0034).
  promotion?: { activity: string; city: string | null };
  // PREMIUM_PAID, PREMIUM_RENEWED, PREMIUM_RENEWAL_FAILED, PREMIUM_ENDING: the
  // end of the paid period, an ISO date, for the bell only (ADR-0042). Never
  // the amount nor the card.
  premiumUntil?: string;
  // SPOT_AVAILABLE, to people with premium who heard first: when the others
  // hear, an ISO date.
  othersToldAt?: string;
};

// ADR-0042: what happened to the recipient's own premium.
export type PremiumNotificationType = Extract<
  NotificationType,
  | 'PREMIUM_PAID'
  | 'PREMIUM_RENEWED'
  | 'PREMIUM_RENEWAL_FAILED'
  | 'PREMIUM_ENDING'
  | 'PREMIUM_CARD_CHANGED'
>;

export type NotificationPerson = { id: string; name: string };
export type NotificationEvent = { id: string; title: string };
export type NotificationGroup = { id: string; name: string };

// The states of a friend request, as the friendship module has them
// (ADR-0026). This module imports no other one, so it keeps its own copy.
export const FRIEND_REQUEST_STATUSES = [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type FriendRequestStatus = (typeof FRIEND_REQUEST_STATUSES)[number];
// FRIEND_REQUEST: the request it is about and where it stands now, so the
// bell shows the buttons only while it waits.
export type NotificationFriendRequest = {
  id: string;
  status: FriendRequestStatus;
};

export type Notification = {
  id: string;
  type: NotificationType;
  payload: NotificationPayload;
  createdAt: Date;
  readAt: Date | null;
  recipientId: string;
  // Who caused it; null for a notification the system sends on its own, or
  // whose author has since been deleted.
  actor: NotificationPerson | null;
  event: NotificationEvent | null;
  group: NotificationGroup | null;
  friendRequest: NotificationFriendRequest | null;
};

export type NotificationPage = { items: Notification[]; total: number };

export type Page = { limit: number; offset: number };

// What a new notification is made of; one is written per recipient.
export type NewNotification = {
  type: NotificationType;
  recipientIds: string[];
  actorId: string | null;
  eventId?: string;
  groupId?: string;
  friendRequestId?: string;
  payload?: NotificationPayload;
};

// The people to tell, each once, and never the one who caused the event: an
// organizer who approves a request knows about it already.
export const recipientsExcept = (
  candidateIds: readonly string[],
  actorId: string | null,
): string[] => [...new Set(candidateIds)].filter((id) => id !== actorId);

// What an edit of an event looks like to the people who go: the moment, and
// the place. Only the address and the kind of venue count as the place; a
// renamed venue ("tělocvična" → "velká tělocvična") is the same place.
export type EventWhenAndWhere = {
  startAt: Date;
  endAt: Date;
  venueType: string;
  location: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  } | null;
};

const sameMoment = (a: Date, b: Date): boolean => a.getTime() === b.getTime();

const samePlace = (
  a: EventWhenAndWhere['location'],
  b: EventWhenAndWhere['location'],
): boolean =>
  a === null || b === null
    ? a === b
    : a.street === b.street &&
      a.city === b.city &&
      a.postalCode === b.postalCode &&
      a.country === b.country;

// Which of the changes an edit made are worth telling the approved
// participants about. Empty when nothing they care about changed.
export const eventChangesOf = (
  before: EventWhenAndWhere,
  after: EventWhenAndWhere,
): EventChange[] => {
  const changes: EventChange[] = [];
  if (
    !sameMoment(before.startAt, after.startAt) ||
    !sameMoment(before.endAt, after.endAt)
  ) {
    changes.push('TIME');
  }
  if (
    before.venueType !== after.venueType ||
    !samePlace(before.location, after.location)
  ) {
    changes.push('PLACE');
  }
  return changes;
};
