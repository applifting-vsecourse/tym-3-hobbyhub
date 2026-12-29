import { Activity } from '@/modules/activity/domain/activity';
import type { ShownRatingScore } from '@/modules/rating/domain/rating';

// Same limits as the CHECK constraints and column widths of `event`.
export const EVENT_TITLE_MIN_LENGTH = 3;
export const EVENT_TITLE_MAX_LENGTH = 80;
export const EVENT_DESCRIPTION_MAX_LENGTH = 2000;
export const EVENT_EQUIPMENT_MAX_LENGTH = 500;
export const EVENT_CONTRIBUTION_NOTE_MAX_LENGTH = 200;
export const EVENT_CANCELLATION_NOTE_MAX_LENGTH = 500;
// ADR-0022: why an administrator hid an event (CHECK
// event_hidden_reason_length in the migration).
export const EVENT_HIDDEN_REASON_MIN_LENGTH = 10;
export const EVENT_HIDDEN_REASON_MAX_LENGTH = 500;
export const EVENT_CHAT_URL_MAX_LENGTH = 500;

// The photo of an event, the same as a profile cover: the id of one of the
// app's covers, or the organizer's own picture, converted to WebP in the browser
// and kept as a data URL. The limit counts the picture, not its base64 text.
export const EVENT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const EVENT_IMAGE_DATA_PREFIX = 'data:image/webp;base64,';
// The longest data URL of a picture of that size (base64 is 4 characters for 3 bytes).
export const EVENT_IMAGE_MAX_LENGTH =
  EVENT_IMAGE_DATA_PREFIX.length + Math.ceil(EVENT_IMAGE_MAX_BYTES / 3) * 4;
export const EVENT_IMAGE_PATTERN =
  /^(?:[a-z0-9-]{1,40}|data:image\/webp;base64,[A-Za-z0-9+/]+={0,2})$/;
export const EVENT_CONTACT_MAX_LENGTH = 200;
// How to get in, shown to the approved participants and the organizers.
export const EVENT_ACCESS_NOTE_MAX_LENGTH = 500;
// Decimal(10, 2)
export const EVENT_CONTRIBUTION_MAX_AMOUNT = 99_999_999.99;
export const EVENT_STREET_MAX_LENGTH = 200;
export const EVENT_CITY_MAX_LENGTH = 100;
export const EVENT_POSTAL_CODE_MAX_LENGTH = 20;
export const EVENT_COUNTRY_MAX_LENGTH = 100;
export const EVENT_PLACE_NAME_MAX_LENGTH = 200;
// A sanity cap, not a business rule: the roster is drawn seat by seat.
export const EVENT_PARTICIPANTS_LIMIT = 500;

// ADR-0039: who the people outside the app are, as far as the organizer
// says, in groups such as "3× muž, 25 let". Age at the event, from 18 like an
// account; someone the organizer knows less of stays unknown. Same
// limits as the CHECK constraints of `event_external_group`; the number of
// groups is a sanity cap.
export const EXTERNAL_GROUP_AGE_MIN = 18;
export const EXTERNAL_GROUP_AGE_MAX = 99;
export const EXTERNAL_GROUP_COUNT_MIN = 1;
export const EXTERNAL_GROUP_COUNT_MAX = EVENT_PARTICIPANTS_LIMIT;
export const EXTERNAL_GROUPS_MAX = 50;

export type ExternalGroup = {
  gender: Gender;
  age: number;
  count: number;
};

/** How many people the groups hold in all. */
export const externalGroupsTotal = (groups: readonly ExternalGroup[]): number =>
  groups.reduce((total, group) => total + group.count, 0);

export type ExternalGroupsViolation = 'EXTERNAL_GROUPS_ABOVE_OCCUPIED';

// The groups describe the seats taken outside the app, so they never
// hold more people than there are such seats. Fewer is fine: the rest is
// unknown.
export const externalGroupsViolations = (
  externalOccupiedSpots: number,
  groups: readonly ExternalGroup[],
): ExternalGroupsViolation[] =>
  externalGroupsTotal(groups) > externalOccupiedSpots
    ? ['EXTERNAL_GROUPS_ABOVE_OCCUPIED']
    : [];

export type EventStatus =
  'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'FINISHED' | 'NOT_HELD';
export type EventVisibility = 'PUBLIC' | 'GROUP_ONLY' | 'PRIVATE';
// ADR-0035: what the organizer picks for a new event. It never changes
// afterwards; a group-only event does not come from the form.
export const NEW_EVENT_VISIBILITIES = [
  'PUBLIC',
  'PRIVATE',
] as const satisfies readonly EventVisibility[];
export type NewEventVisibility = (typeof NEW_EVENT_VISIBILITIES)[number];
// ADR-0029: a place or online. Whether a place's exact address is
// public is the organizer's choice, `isAddressPublic`, not a kind of venue.
export type VenueType = 'PLACE' | 'ONLINE';

// MANUAL: the organizer decides every request to join. AUTOMATIC: a
// request takes a free seat at once.
export const APPROVAL_MODES = ['MANUAL', 'AUTOMATIC'] as const;
export type ApprovalMode = (typeof APPROVAL_MODES)[number];

// Every venue type, for an edit, which keeps the kind of the event. A new
// event is at a place only: ONLINE waits for the PO's decision on
// ADR-0006, and the API does not offer it for a new event.
export const VENUE_TYPES = [
  'PLACE',
  'ONLINE',
] as const satisfies readonly VenueType[];

// Model datatype `Location` (ADR-0001). The coordinates come from the address
// the organizer picked from the suggestions; an address typed by hand
// has none until the server geocodes it.
export type EventLocation = {
  street: string;
  city: string;
  postalCode: string;
  country: string;
  placeName: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type FillState = 'BELOW_MINIMUM' | 'MINIMUM_REACHED' | 'FULL';

// Derived attributes of the domain model (ADR-0009). Occupancy is the seats
// taken outside the app plus the approved participants.
export type Occupancy = {
  externalOccupiedSpots: number;
  approvedCount: number;
  occupiedSpots: number;
  missingToMinimum: number;
  freeSpots: number;
  fillState: FillState;
};

export const occupancyOf = (event: {
  minParticipants: number;
  maxParticipants: number;
  externalOccupiedSpots: number;
  approvedCount: number;
}): Occupancy => {
  const occupiedSpots = event.externalOccupiedSpots + event.approvedCount;
  const missingToMinimum = Math.max(0, event.minParticipants - occupiedSpots);
  const freeSpots = Math.max(0, event.maxParticipants - occupiedSpots);
  const fillState: FillState =
    missingToMinimum > 0
      ? 'BELOW_MINIMUM'
      : freeSpots > 0
        ? 'MINIMUM_REACHED'
        : 'FULL';
  return {
    externalOccupiedSpots: event.externalOccupiedSpots,
    approvedCount: event.approvedCount,
    occupiedSpots,
    missingToMinimum,
    freeSpots,
    fillState,
  };
};

// The free seats of one event just before a change and right after it,
// both counted under the event's lock, so no other change slips in between.
export type SpotChange = {
  freeSpotsBefore: number;
  freeSpotsAfter: number;
};

// Whether a change turned a full event into one with a free seat, the
// one moment the people watching it hear about. More seats freeing up on an
// event that has one already, or a full event staying full, is not it.
export const spotBecameFree = ({
  freeSpotsBefore,
  freeSpotsAfter,
}: SpotChange): boolean => freeSpotsBefore <= 0 && freeSpotsAfter > 0;

export type Event = Occupancy & {
  id: string;
  // ADR-0039: who the people outside the app are; organizers only.
  externalGroups: ExternalGroup[];
  title: string;
  description: string;
  equipment: string | null;
  // The photo of the event, see EVENT_IMAGE_PATTERN.
  imageUrl: string | null;
  status: EventStatus;
  visibility: EventVisibility;
  venueType: VenueType;
  // ADR-0029: everyone who sees the event sees its exact address.
  isAddressPublic: boolean;
  approvalMode: ApprovalMode;
  // ADR-0051: whether a full event takes substitutes, and how many at
  // most (null: no limit).
  allowsSubstitutes: boolean;
  maxSubstitutes: number | null;
  startAt: Date;
  endAt: Date;
  publishedAt: Date | null;
  createdAt: Date;
  minParticipants: number;
  maxParticipants: number;
  // Information only: what one pays, never a payment through the app.
  contributionAmount: number | null;
  contributionNote: string | null;
  // How an approved participant reaches the group; see
  // `ParticipantEventInfo`. Never in the public detail.
  contact: string | null;
  externalChatUrl: string | null;
  accessNote: string | null;
  location: EventLocation | null;
  activity: Activity;
  organizerId: string;
  cancellationReason: string | null;
  cancellationNote: string | null;
  // ADR-0022: hidden by an administrator, and why. Only the organizers
  // and the administration ever see the reason.
  isHidden: boolean;
  hiddenReason: string | null;
};

// What the rules about an event's seats need to know: who runs it, when and in
// what state, and the seats left.
export type EventFacts = {
  id: string;
  status: EventStatus;
  // Who may see it (`canSeeEvent`): the group decides for a group-only event.
  visibility: EventVisibility;
  groupId: string | null;
  // The secret of a private event's invite link, null when the link is
  // off. Leaves the server only towards the organizers.
  inviteToken: string | null;
  startAt: Date;
  endAt: Date;
  approvalMode: ApprovalMode;
  // The organizer and the co-organizers.
  organizerIds: string[];
  freeSpots: number;
  // A hidden event exists only for its organizers, who cannot run it.
  isHidden: boolean;
} & SubstituteFacts;

// ADR-0051: the substitutes of a full event. The same limits as the CHECK
// `event_max_substitutes_range`.
export const EVENT_MAX_SUBSTITUTES_MIN = 1;
export const EVENT_MAX_SUBSTITUTES_MAX = 99;

export type SubstituteFacts = {
  allowsSubstitutes: boolean;
  // Null: no limit.
  maxSubstitutes: number | null;
  // The people waiting as substitutes now.
  substituteCount: number;
};

// Whether a new person may become a substitute: OFF when the organizer
// switched them off, FULL when there are as many as the organizer allows.
// Switching off or lowering the maximum sends nobody away; it only stops
// new ones.
export const substituteRoomOf = (
  event: SubstituteFacts,
): 'OPEN' | 'OFF' | 'FULL' => {
  if (!event.allowsSubstitutes) return 'OFF';
  if (
    event.maxSubstitutes !== null &&
    event.substituteCount >= event.maxSubstitutes
  ) {
    return 'FULL';
  }
  return 'OPEN';
};

// Who may see an event that is not a draft and not hidden by a
// moderator. A public one, everyone. A group-only one, the group's members,
// its organizers, and whoever holds or awaits a seat on it, so someone who
// left the group can still see the event and cancel. A private one
// (ADR-0035) the same involved people, and whoever comes with its invite link.
export type EventViewer = {
  isGroupMember: boolean;
  // An organizer, or holding or awaiting a seat (`INVOLVED_PARTICIPATION_STATUSES`).
  isInvolved: boolean;
  // They came with the event's working invite link (`isInviteValid`).
  hasInvite: boolean;
};

export const canSeeEvent = (
  visibility: EventVisibility,
  viewer: EventViewer,
): boolean => {
  switch (visibility) {
    case 'PUBLIC':
      return true;
    case 'GROUP_ONLY':
      return viewer.isGroupMember || viewer.isInvolved;
    case 'PRIVATE':
      return viewer.isInvolved || viewer.hasInvite;
  }
};

// ADR-0035: whether `invite` is the event's invite link and still lets
// people in: until the planned end, also when the event is full, started or
// called off, so the link explains why one cannot join.
export const isInviteValid = (
  event: Pick<EventFacts, 'visibility' | 'inviteToken' | 'endAt'>,
  invite: string | undefined,
  now: Date,
): boolean =>
  event.visibility === 'PRIVATE' &&
  event.inviteToken !== null &&
  event.inviteToken === invite &&
  event.endAt.getTime() > now.getTime();

// Why the organizers cannot read, renew or turn off the invite link:
// only a private event has one, and only until it ends.
export type InviteLinkViolation = 'EVENT_NOT_PRIVATE' | 'EVENT_OVER';

export const inviteLinkViolations = (
  event: Pick<EventFacts, 'visibility' | 'endAt'>,
  now: Date,
): InviteLinkViolation[] => {
  if (event.visibility !== 'PRIVATE') return ['EVENT_NOT_PRIVATE'];
  return event.endAt.getTime() <= now.getTime() ? ['EVENT_OVER'] : [];
};

// Participations that tie a person to an event for `canSeeEvent`; a pending
// request to join counts too.
export const INVOLVED_PARTICIPATION_STATUSES = [
  'APPROVED',
  'WAITLISTED',
  'INVITED',
  'ATTENDED',
  'NO_SHOW',
] as const;

// What deciding a request to join needs to know about a public event
// and one person: the event's facts, and whether they have a seat.
export type EventSeatFacts = EventFacts & {
  hasSeat: boolean;
  // ADR-0051: waiting as a substitute.
  isSubstitute: boolean;
};

// The one rule for who may run an event: its organizer or a co-organizer.
// Every organizer-only feature asks this, never `organizerId` alone.
export const isOrganizerOf = (
  event: Pick<EventFacts, 'organizerIds'>,
  userId: string,
): boolean => event.organizerIds.includes(userId);

export type CreateEventData = {
  // PRIVATE needs HobbyHub Premium.
  visibility: NewEventVisibility;
  title: string;
  activityId: string;
  description: string;
  equipment?: string;
  // Whether everyone sees the exact address, or only the people with a
  // seat. A new event is always at a place (ADR-0006).
  isAddressPublic: boolean;
  approvalMode: ApprovalMode;
  // ADR-0051: switching them off or lowering the maximum sends no
  // substitute away.
  allowsSubstitutes: boolean;
  maxSubstitutes: number | null;
  startAt: Date;
  endAt: Date;
  location: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
    placeName?: string;
    // Both or neither.
    latitude?: number;
    longitude?: number;
  };
  minParticipants: number;
  maxParticipants: number;
  externalOccupiedSpots: number;
  // Replaces the whole composition when sent. Left out, a new event has
  // none and an edit keeps what the event has.
  externalGroups?: ExternalGroup[];
  contributionAmount?: number;
  contributionNote?: string;
  contact?: string;
  externalChatUrl?: string;
  // The id of an app's cover or an own picture; null (an edit) removes it, and
  // an edit that leaves it out keeps the one the event has.
  imageUrl?: string | null;
  accessNote?: string;
};

export type EventRuleViolation =
  | 'START_NOT_IN_FUTURE'
  | 'END_NOT_AFTER_START'
  | 'MIN_ABOVE_MAX'
  | 'OCCUPIED_ABOVE_MAX'
  | ExternalGroupsViolation
  | 'NOTE_WITHOUT_AMOUNT'
  | 'POSITION_INCOMPLETE';

// Rules between fields that a single-field check cannot see. The form checks
// the same ones before sending; the server is the one that counts.
export const eventRuleViolations = (
  data: Pick<
    CreateEventData,
    | 'startAt'
    | 'endAt'
    | 'minParticipants'
    | 'maxParticipants'
    | 'externalOccupiedSpots'
    | 'externalGroups'
    | 'contributionAmount'
    | 'contributionNote'
  > & {
    location?: Pick<CreateEventData['location'], 'latitude' | 'longitude'>;
  },
  now: Date,
): EventRuleViolation[] => {
  const violations: EventRuleViolation[] = [];
  if (data.startAt.getTime() <= now.getTime()) {
    violations.push('START_NOT_IN_FUTURE');
  }
  if (data.endAt.getTime() <= data.startAt.getTime()) {
    violations.push('END_NOT_AFTER_START');
  }
  if (data.minParticipants > data.maxParticipants) {
    violations.push('MIN_ABOVE_MAX');
  }
  if (data.externalOccupiedSpots > data.maxParticipants) {
    violations.push('OCCUPIED_ABOVE_MAX');
  }
  // An edit that leaves the groups out is checked with the event's own ones
  // (the service passes them in).
  violations.push(
    ...externalGroupsViolations(
      data.externalOccupiedSpots,
      data.externalGroups ?? [],
    ),
  );
  if (
    data.contributionNote !== undefined &&
    data.contributionAmount === undefined
  ) {
    violations.push('NOTE_WITHOUT_AMOUNT');
  }
  // A position is a latitude and a longitude together: one alone says nothing.
  if (
    (data.location?.latitude === undefined) !==
    (data.location?.longitude === undefined)
  ) {
    violations.push('POSITION_INCOMPLETE');
  }
  return violations;
};

// An edit keeps the kind of event: an online event stays online and has no
// address, the others always have one. Who may see it never changes.
export type UpdateEventData = Omit<
  CreateEventData,
  'location' | 'visibility'
> & {
  venueType: VenueType;
  location?: CreateEventData['location'];
};

export type CancelEventData = {
  cancellationReasonId: string;
  cancellationNote?: string;
};

export type EventChangeViolation =
  | 'EVENT_HIDDEN'
  | 'EVENT_NOT_CHANGEABLE'
  | 'EVENT_NOT_CANCELLABLE'
  | 'MAX_BELOW_OCCUPIED'
  | ExternalGroupsViolation
  | 'VENUE_KIND_CHANGED'
  | 'LOCATION_REQUIRED'
  | 'LOCATION_NOT_ALLOWED';

const hasStarted = (event: Pick<Event, 'startAt'>, now: Date): boolean =>
  event.startAt.getTime() <= now.getTime();

// A draft or published event can be edited until it starts; only a
// published one can be cancelled, and not once it has started either. One an
// administrator hid can be cancelled, not edited (ADR-0022).
export const eventChangeViolations = (
  event: Pick<
    Event,
    'status' | 'startAt' | 'approvedCount' | 'venueType' | 'isHidden'
  >,
  change:
    | {
        kind: 'update';
        maxParticipants: number;
        externalOccupiedSpots: number;
        venueType: VenueType;
        hasLocation: boolean;
        isAddressPublic: boolean;
      }
    | { kind: 'cancel' },
  now: Date,
): EventChangeViolation[] => {
  if (change.kind === 'cancel') {
    return event.status === 'PUBLISHED' && !hasStarted(event, now)
      ? []
      : ['EVENT_NOT_CANCELLABLE'];
  }
  if (event.isHidden) return ['EVENT_HIDDEN'];
  const changeable =
    (event.status === 'DRAFT' || event.status === 'PUBLISHED') &&
    !hasStarted(event, now);
  if (!changeable) return ['EVENT_NOT_CHANGEABLE'];
  const violations: EventChangeViolation[] = [];
  // Pending requests take no seat, so only approved and outside people count;
  // the outside seats are the ones in this very edit.
  if (
    change.maxParticipants <
    change.externalOccupiedSpots + event.approvedCount
  ) {
    violations.push('MAX_BELOW_OCCUPIED');
  }
  // ONLINE is not offered for new events (ADR-0006), so it cannot be switched
  // to or from; an online event is edited as it is.
  if ((change.venueType === 'ONLINE') !== (event.venueType === 'ONLINE')) {
    violations.push('VENUE_KIND_CHANGED');
  }
  if (change.venueType !== 'ONLINE' && !change.hasLocation) {
    violations.push('LOCATION_REQUIRED');
  }
  // An online event has no address to show, nor to make public.
  if (
    change.venueType === 'ONLINE' &&
    (change.hasLocation || change.isAddressPublic)
  ) {
    violations.push('LOCATION_NOT_ALLOWED');
  }
  return violations;
};

// A new number of seats outside the app, and who those people
// are; groups left out keep the event's own.
// Either may be left out: groups alone are checked against the seats the event
// has when they are written, so they never undo a number changed meanwhile.
export type ExternalSpotsChange = {
  externalOccupiedSpots?: number;
  externalGroups?: ExternalGroup[];
};

// The organizer keeps the seats of people outside the app up to date
// after creating the event. The same boundary as an edit, and the same rule
// for the seats: outside plus approved never above the maximum. The
// composition (the new one, or the event's own when it is left out) has to
// fit into the new number.
export const externalSpotsViolations = (
  event: Pick<
    Event,
    | 'status'
    | 'startAt'
    | 'maxParticipants'
    | 'approvedCount'
    | 'isHidden'
    | 'externalGroups'
    | 'externalOccupiedSpots'
  >,
  change: ExternalSpotsChange,
  now: Date,
): Extract<
  EventChangeViolation,
  | 'EVENT_HIDDEN'
  | 'EVENT_NOT_CHANGEABLE'
  | 'MAX_BELOW_OCCUPIED'
  | 'EXTERNAL_GROUPS_ABOVE_OCCUPIED'
>[] => {
  if (event.isHidden) return ['EVENT_HIDDEN'];
  const changeable =
    (event.status === 'DRAFT' || event.status === 'PUBLISHED') &&
    !hasStarted(event, now);
  if (!changeable) return ['EVENT_NOT_CHANGEABLE'];
  const seats = change.externalOccupiedSpots ?? event.externalOccupiedSpots;
  return [
    // A number left out is not a change of the seats, so not checked again.
    ...(change.externalOccupiedSpots !== undefined &&
    change.externalOccupiedSpots + event.approvedCount > event.maxParticipants
      ? (['MAX_BELOW_OCCUPIED'] as const)
      : []),
    ...externalGroupsViolations(
      seats,
      change.externalGroups ?? event.externalGroups,
    ),
  ];
};

// Who an edit or a cancellation concerns (ADR-0015): the approved
// participants, the people still waiting for a decision, and the
// substitutes (ADR-0051).
export type EventAudience = {
  participantIds: string[];
  applicantIds: string[];
  waitlistedIds: string[];
};

// ADR-0022: who hiding an event, or bringing it back, concerns: the
// audience of a change, and the organizers.
export type HiddenEventAudience = EventAudience & {
  organizerIds: string[];
};

// ADR-0022: an administrator hides any event but a draft, and brings
// back only a hidden one.
export type EventModeration = 'HIDE' | 'RESTORE';
export type EventModerationViolation =
  'EVENT_IS_DRAFT' | 'EVENT_ALREADY_HIDDEN' | 'EVENT_NOT_HIDDEN';

export const eventModerationViolations = (
  event: Pick<Event, 'status' | 'isHidden'>,
  moderation: EventModeration,
): EventModerationViolation[] => {
  if (moderation === 'RESTORE') {
    return event.isHidden ? [] : ['EVENT_NOT_HIDDEN'];
  }
  if (event.status === 'DRAFT') return ['EVENT_IS_DRAFT'];
  return event.isHidden ? ['EVENT_ALREADY_HIDDEN'] : [];
};

// Only people who still expect the event hear that it went or came back: not
// for one that is over or was called off.
export const moderationConcernsPeople = (
  event: Pick<Event, 'status' | 'endAt'>,
  now: Date,
): boolean =>
  event.status === 'PUBLISHED' && event.endAt.getTime() > now.getTime();

// What a guarded write reports: the changed event, or the rule that no longer
// held when the write was made.
export type EventChangeResult =
  { ok: true; event: Event } | { ok: false; violation: EventChangeViolation };

// ADR-0051: what giving free seats to the substitutes did, under the
// event's lock: who got one, and how many seats stayed free after.
export type SubstitutePromotion = {
  promotedIds: string[];
  freeSpots: number;
};

// Whether the substitutes of the event may get a free seat now: only
// while it is published, not hidden and has not started. After the start
// they keep waiting, and nobody moves up any more.
export const promotesSubstitutes = (
  event: Pick<Event, 'status' | 'isHidden' | 'startAt'>,
  now: Date,
): boolean =>
  event.status === 'PUBLISHED' &&
  !event.isHidden &&
  event.startAt.getTime() > now.getTime();

// An edit that may change the seats also says how many were free just
// before it, so the service can tell a full event that got a free seat.
export type EventSeatsChangeResult =
  | { ok: true; event: Event; freeSpotsBefore: number }
  | { ok: false; violation: EventChangeViolation };

// ---------------------------------------------------------------------------
// Public event list
// ---------------------------------------------------------------------------

export const EVENT_LIST_DEFAULT_LIMIT = 20;
export const EVENT_LIST_MAX_LIMIT = 50;

export type Page = { limit: number; offset: number };

// Similar events under an event detail: how many are offered, and how far from
// the start of the viewed event another one may start to count as "around the
// same time".
export const SIMILAR_EVENTS_LIMIT = 4;
export const SIMILAR_EVENTS_WINDOW_DAYS = 14;

export const EVENT_LIST_MAX_ACTIVITY_FILTERS = 50;

export const EVENT_LIST_SEARCH_MAX_LENGTH = 100;
export const EVENT_LIST_LOCATION_MAX_LENGTH = 100;

// The zone in which "a day" is read by the date filter: where the events are.
export const EVENT_LIST_TIME_ZONE = 'Europe/Prague';

export type EventListFilterViolation =
  | 'DATE_FROM_AFTER_DATE_TO'
  | 'PRICE_FROM_AFTER_PRICE_TO'
  | 'DURATION_FROM_AFTER_DURATION_TO'
  | 'CAPACITY_FROM_AFTER_CAPACITY_TO';

// The limits of the number ranges of the public list: sanity caps that
// keep the query sensible, not business rules.
export const EVENT_LIST_MAX_DURATION_HOURS = 24 * 31;

const reversed = (from?: number, to?: number): boolean =>
  from !== undefined && to !== undefined && from > to;

// Rules between the fields of the list filter. ISO dates compare as text.
export const eventListFilterViolations = (
  filter: Pick<EventFilter, 'dateFrom' | 'dateTo'> & Partial<EventListRanges>,
): EventListFilterViolation[] => [
  ...(filter.dateFrom && filter.dateTo && filter.dateFrom > filter.dateTo
    ? (['DATE_FROM_AFTER_DATE_TO'] as const)
    : []),
  ...(reversed(filter.priceFrom, filter.priceTo)
    ? (['PRICE_FROM_AFTER_PRICE_TO'] as const)
    : []),
  ...(reversed(filter.durationHoursFrom, filter.durationHoursTo)
    ? (['DURATION_FROM_AFTER_DURATION_TO'] as const)
    : []),
  ...(reversed(filter.capacityFrom, filter.capacityTo)
    ? (['CAPACITY_FROM_AFTER_CAPACITY_TO'] as const)
    : []),
];

// TODO: similar spellings ("Brno" ~ "Brnoo") need matching by
// similarity. The radius around a picked place is `EventListFilter.around`;
// `location` stays as the text filter of the other listings.
// What the public list can be narrowed by. Nothing set means all.
// `search` matches title, place, city, district and activity; `location` the
// place, city and district. Both ignore case and diacritics, and every word of
// a text has to match (in any of those fields).
//
// `near` is the visitor's position: the list is then sorted by distance
// from it instead of by start time.
export type GeoPoint = { latitude: number; longitude: number };

// The filter itself, shared by every listing of events: the public list and a
// person's own overview.
export type EventFilter = {
  activityIds: string[];
  search?: string;
  location?: string;
  // Calendar days (YYYY-MM-DD, inclusive) on which the event starts, in
  // `EVENT_LIST_TIME_ZONE`; either end may be left open.
  dateFrom?: string;
  dateTo?: string;
  // ADR-0022: people whose events do not exist for the one asking
  // (`UserBlockVisibility.hiddenFor`); never from the request.
  hiddenOrganizerIds?: string[];
};

// What only the public list can be narrowed by besides the `EventFilter`;
// every range is inclusive and either end may be left open.
// `price` is the contribution per seat in CZK (an event without one costs 0),
// `duration` is hours from start to end, `capacity` is how many people the event
// holds in all, and `onlyWithFreeSpots` keeps the events that still have a seat.
export type EventListRanges = {
  onlyWithFreeSpots?: boolean;
  /**
   * "Last minute": only events that have not started and start within
   * this many hours.
   */
  startsWithinHours?: number;
  priceFrom?: number;
  priceTo?: number;
  durationHoursFrom?: number;
  durationHoursTo?: number;
  capacityFrom?: number;
  capacityTo?: number;
};

// The place the visitor picked and how far from it an event may be, in km.
// Only the public list offers it. Events without a position and online events
// are left out; the page says how many of the first kind were.
export type AroundFilter = GeoPoint & { radiusKm: number };

// The largest radius the server takes; the page offers 5, 10, 25 and 50 km.
export const EVENT_LIST_MAX_RADIUS_KM = 50;

export type EventListFilter = EventFilter &
  EventListRanges & { near?: GeoPoint; around?: AroundFilter };

// The organizer's own list ("Pořádám") can be narrowed to the private
// events, so one whose invite link got lost is easy to find again.
export type OrganizedEventFilter = EventFilter & { onlyPrivate?: boolean };

export const NO_EVENT_FILTER: EventFilter = { activityIds: [] };

export { foldForSearch } from '@/shared/search/fold-for-search';

// What a row in the event list needs. The address is deliberately only
// approximate: the street never leaves the server here, and unless the
// organizer made the address public, the name of the place and its
// coordinates (perhaps someone's home) are dropped too.
export type EventListItem = {
  id: string;
  title: string;
  imageUrl: string | null;
  startAt: Date;
  endAt: Date;
  venueType: VenueType;
  isAddressPublic: boolean;
  placeName: string | null;
  district: string | null;
  city: string | null;
  level: string | null;
  // For the map: the exact position of a public address, the middle of a grid
  // cell for a hidden one (ADR-0033); null when the event has no coordinates
  // yet (geocoding).
  latitude: number | null;
  longitude: number | null;
  // Set when the position is only approximate: the radius in metres of the
  // area that holds the place. Null for an exact position or none.
  approximateRadiusM: number | null;
  // Straight-line distance from `EventListFilter.near`, in km, to the position
  // above; null without it.
  distanceKm: number | null;
  activity: Activity;
  // Needed for the event to happen; "missing" always counts towards this.
  minParticipants: number;
  maxParticipants: number;
  // Approved and attended people plus those the organizer brought along.
  takenCount: number;
  // Who runs it and the group behind it, public like on the detail (visibility
  // matrix), so a row on a large screen can say so. Only a public,
  // active group is named.
  organizerId: string;
  organizerName: string;
  // ADR-0041: the premium badge by the organizer's name. Only for a signed-in
  // viewer; undefined for a visitor and where the card does not show it.
  isOrganizerPremium?: boolean;
  group: { id: string; name: string } | null;
  // Per seat in CZK; information only, nothing is paid in the app.
  contributionAmount: number | null;
  // Only the organizer's own list ever holds a hidden event.
  isHidden: boolean;
  // ADR-0034: its organizer paid to have it sent to people. Everyone who
  // sees the event may know (visibility matrix).
  isPromoted: boolean;
  // ADR-0037: topped by its organizer and not started yet: first in the
  // lists. Paid promotion too, so it is marked as one.
  isTopped: boolean;
  // A private event shows only on the lists of the people on it.
  visibility: EventVisibility;
};

export type EventListPage = {
  items: EventListItem[];
  total: number;
  // With a radius filter, the events that fit every other filter but have
  // no position, so the radius could not place them.
  withoutLocationCount?: number;
};

// The events of a group, on its page. Not over yet soonest first, or
// over (or called off before) newest first.
export type GroupEventsPeriod = 'upcoming' | 'past';

// A card of a group's event: cancelled ones stay in the list, so members know
// it is off, and a group-only one says so.
export type GroupEventListItem = EventListItem & {
  status: Exclude<EventStatus, 'DRAFT'>;
  visibility: 'PUBLIC' | 'GROUP_ONLY';
};

export type GroupEventPage = {
  items: GroupEventListItem[];
  total: number;
  // Only for a non-member asking for the past: how many group-only events
  // there were. A number and nothing else, so the page can show blurred
  // placeholders without the events leaving the server.
  hiddenCount?: number;
};

export const GROUP_EVENTS_PAGE_SIZE = 10;

// ADR-0026: the events of friends. A friend counts on an event they hold
// a seat on (approved, or attended once it is over; never pending, waitlisted
// or a no-show) or organize. A page of 10 at a time.
export const FRIEND_EVENTS_PAGE_SIZE = 10;

export const FRIEND_SEAT_STATUSES = ['APPROVED', 'ATTENDED'] as const;

// Upcoming: not over yet, so one going on now still counts; past: over.
export type EventPeriod = GroupEventsPeriod;

/**
 * Which friends' switch applies to an event: upcoming until it ends, past
 * after. A cancelled event, one that did not take place or a draft has no
 * friends to show (null).
 */
export const friendPeriodOf = (
  event: { status: EventStatus; endAt: Date },
  now: Date,
): EventPeriod | null => {
  if (event.status !== 'PUBLISHED' && event.status !== 'FINISHED') return null;
  return event.endAt.getTime() > now.getTime() ? 'upcoming' : 'past';
};

/**
 * Who looks at events through a friend, as the queries need it: the groups
 * they are in (for group-only events) and the people whose events do not
 * exist for them.
 */
export type EventViewerScope = {
  userId: string;
  groupIds: string[];
  hiddenOrganizerIds: string[];
};

/** A friend on an event: only what their public profile shows. */
export type EventFriend = {
  id: string;
  /** The nickname, the one name a person has (ADR-0025). */
  name: string;
  image: string | null;
};

/** A page of the events of one person, as a friend may see them. */
export type PersonEventPage = {
  items: EventListItem[];
  total: number;
  /** Where the next page starts; null on the last one. */
  nextOffset: number | null;
};

/** An upcoming event my friends go to or organize, with which of them. */
export type FriendsEventItem = {
  event: EventListItem;
  friends: EventFriend[];
};

export type FriendsEventPage = {
  items: FriendsEventItem[];
  total: number;
  nextOffset: number | null;
};

/** The detail of an event, with my friends on it when I am signed in. */
export type EventDetailWithFriends = {
  event: EventDetail;
  /** Absent for a visitor, who has no friends. */
  friends?: EventFriend[];
  /**
   * ADR-0041: whether the main organizer has premium, for the badge by
   * their name. Only for a signed-in viewer; a visitor never learns it.
   */
  isOrganizerPremium?: boolean;
};

/** Where the next page starts after `count` items from `offset`, of `total`. */
export const nextOffsetOf = (
  offset: number,
  count: number,
  total: number,
): number | null =>
  count > 0 && offset + count < total ? offset + count : null;

// Statistics are hidden below this many included people, so nobody can be
// picked out of them. Registered participants are included only from
// this many of them on, whatever the people outside the app add (ADR-0039).
export const MIN_STATS_PARTICIPANTS = 3;

// A public detail also shows cancelled and over events, never drafts.
export type PublicEventStatus =
  'PUBLISHED' | 'CANCELLED' | 'FINISHED' | 'NOT_HELD';
export type Gender = 'MALE' | 'FEMALE';

// ADR-0055: what the viewer gets of the composition. `VISIBLE` also while
// there are too few people for it, `LOCKED` when premium would show one, and
// `NOT_OFFERED` when there is nothing to show them, with premium or without.
export const STATS_ACCESS = ['VISIBLE', 'LOCKED', 'NOT_OFFERED'] as const;
export type StatsAccess = (typeof STATS_ACCESS)[number];

// Anonymized composition of the people on an event (ADR-0039): `included` is
// how many the figures rest on, the people outside the app the organizer
// described and, from three of them on, the registered participants with a
// year of birth and a gender. Everyone else of the `total` taken seats is
// `unknown` in the gender split, so it adds up to `total`.
export type ParticipantStats = {
  included: number;
  total: number;
  medianAge: number | null;
  // How many of the included people the median rests on: the registered
  // participants once there are three of them, the people outside the app
  // until then, never both (ADR-0039).
  medianAgeIncluded: number;
  gender: { male: number; female: number; unknown: number } | null;
};

// What only the organizers and the approved participants of a public
// event may see (visibility matrix): the exact address and the ways to reach
// the organizer. The public `EventDetail` holds all of it back.
export type ParticipantEventInfo = {
  venueType: VenueType;
  location: EventLocation | null;
  organizerName: string;
  contact: string | null;
  externalChatUrl: string | null;
  accessNote: string | null;
};

export type EventDetail = EventListItem & {
  description: string;
  equipment: string | null;
  contributionNote: string | null;
  status: PublicEventStatus;
  approvalMode: ApprovalMode;
  // ADR-0051: everyone who sees the event sees how many substitutes wait;
  // their names only the organizers.
  allowsSubstitutes: boolean;
  maxSubstitutes: number | null;
  substituteCount: number;
  cancellationReason: string | null;
  cancellationNote: string | null;
  // A group-only and a private event say so.
  visibility: EventVisibility;
  stats: ParticipantStats | null;
  statsAccess: StatsAccess;
  // How many included people the stats need, so the UI can say when they appear.
  statsMinParticipants: number;
  // Set only when an organizer opens their event an administrator hid;
  // nobody else ever gets a hidden event.
  hiddenReason: string | null;
  // ADR-0027: what the participants' revealed ratings say of the event,
  // the same for everyone: both null below three ratings.
  rating: ShownRatingScore;
  // ADR-0029: the exact address, for everyone who sees the event, when
  // the organizer made it public; null otherwise (then only the people with a
  // seat get it, through `ParticipantEventInfo`).
  location: EventLocation | null;
};

export type ContactKind = 'email' | 'phone';

// The organizer's contact is an e-mail or a phone number; a link to a group chat
// has its own field. Null when it is neither.
export const contactKindOf = (value: string): ContactKind | null => {
  const text = value.trim();
  // No "/" or ":" before the "@", so a link such as https://example.com/@jana.novak is not an e-mail.
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]{2,}$/.test(text)) return 'email';
  // Digits with an optional leading + and the usual separators, nine digits at least:
  // a date or a run of dashes is no phone number.
  if (
    /^\+?[0-9][0-9 ()-]{5,}$/.test(text) &&
    (text.match(/[0-9]/g) ?? []).length >= 9
  )
    return 'phone';
  return null;
};

// An event as the administration lists it. Every event, whatever its
// status, visibility or moderation (the visibility matrix: Superadmin).
export type AdminEventListItem = {
  id: string;
  title: string;
  status: EventStatus;
  visibility: EventVisibility;
  isHidden: boolean;
  startAt: Date;
  createdAt: Date;
  activityName: string;
  organizer: { id: string; name: string };
  group: { id: string; name: string } | null;
};

// Everyone who holds or waits for a seat, with the state of it.
export type AdminEventParticipant = {
  userId: string;
  name: string;
  status:
    | 'APPROVED'
    | 'WAITLISTED'
    | 'CANCELLED'
    | 'ATTENDED'
    | 'NO_SHOW'
    | 'INVITED'
    | 'DECLINED';
  waitlistPosition: number | null;
};

export type AdminEventDetail = {
  event: Event;
  isHidden: boolean;
  // When and by whom; the reason is on `event`. Null for an event
  // hidden before ADR-0022.
  hiddenAt: Date | null;
  hiddenBy: { id: string; name: string } | null;
  organizer: { id: string; name: string; email: string };
  group: { id: string; name: string } | null;
  // ADR-0037: whether, when and by whom the event was topped; `isActive`
  // while it still puts the event first (published, until the start).
  topping: {
    toppedAt: Date;
    toppedBy: { id: string; name: string };
    isActive: boolean;
    // ADR-0038: paid for over the monthly limit.
    isPaid: boolean;
  } | null;
  participants: AdminEventParticipant[];
};

// A person's events in the administration's user detail: what they
// organize (main or co-organizer) and where they hold or held a seat.
export type AdminUserEvents = {
  organized: AdminEventListItem[];
  participations: (AdminEventListItem & {
    participationStatus: AdminEventParticipant['status'];
  })[];
};

export const ADMIN_USER_EVENTS_LIMIT = 50;

// The most hours ahead "Last minute" may look in the event list.
export const EVENT_LIST_MAX_STARTS_WITHIN_HOURS = 48;

// How one row of the landing page picks its events. Every row holds
// only what the event list shows (public, published, not hidden) and on top
// of it: not started yet, a free seat left, not organized by the viewer.
// `order` decides which come first; the rest narrows the row.
export type LandingEventOrder = 'soonest' | 'top' | 'nearest';

export type LandingEventSelection = {
  order: LandingEventOrder;
  limit: number;
  /** Within the radius of a point; an event without a position is left out. */
  around?: AroundFilter;
  /** In this city, ignoring case. */
  city?: string;
};

// What the viewer already is on an event a landing row shows.
export type ViewerEventState = 'JOINED' | 'PENDING';

// A city with upcoming events, for the visitor's choice of "near".
export type LandingCity = { city: string; eventCount: number };

// A day of the landing page's week (YYYY-MM-DD, `EVENT_LIST_TIME_ZONE`): how
// many events a row could show on it, and the first few of them.
export type LandingDayEvents = {
  date: string;
  eventCount: number;
  eventIds: string[];
};
