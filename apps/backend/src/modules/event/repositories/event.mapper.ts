import {
  ParticipationStatus,
  Prisma,
  Activity as PrismaActivity,
  Event as PrismaEvent,
  Group as PrismaGroup,
  Level as PrismaLevel,
} from '@/generated/prisma/client';
import { approximatePosition } from '@/modules/event/domain/approximate-position';
import {
  Event,
  EventFacts,
  EventListItem,
  EventLocation,
  ExternalGroup,
  occupancyOf,
} from '@/modules/event/domain/event';
import { isToppedAt } from '@/modules/event/domain/event-topping';
import { isPubliclyVisible } from '@/modules/group/domain/group';
import { LIST_TAKEN_STATUSES } from './event-list.sql';

// Approved participations are the only ones that take a seat (ADR-0009).
// The composition outside the app, in a fixed order (men first, then by
// age), so the organizer's form shows it the same way every time.
export const externalGroupsSelect = {
  select: { gender: true, age: true, count: true },
  orderBy: [{ gender: 'asc' }, { age: 'asc' }, { count: 'desc' }],
} as const satisfies Prisma.Event$externalGroupsArgs;

export const include = {
  activity: true,
  cancellationReason: true,
  externalGroups: externalGroupsSelect,
  _count: {
    select: {
      participations: { where: { status: ParticipationStatus.APPROVED } },
    },
  },
} as const;

type PrismaEventWithRelations = PrismaEvent & {
  activity: PrismaActivity;
  cancellationReason: { name: string } | null;
  externalGroups: ExternalGroup[];
  _count: { participations: number };
};

// What the rules about seats read of an event (`EventFacts`). The approved
// people come along, so a caller can find one of them without a second query.
export const eventFactsSelect = {
  id: true,
  status: true,
  visibility: true,
  groupId: true,
  inviteToken: true,
  startAt: true,
  endAt: true,
  approvalMode: true,
  minParticipants: true,
  maxParticipants: true,
  externalOccupiedSpots: true,
  organizerId: true,
  isHidden: true,
  allowsSubstitutes: true,
  maxSubstitutes: true,
  coOrganizers: { select: { id: true } },
  participations: {
    where: {
      status: {
        in: [ParticipationStatus.APPROVED, ParticipationStatus.WAITLISTED],
      },
    },
    select: { userId: true, status: true },
  },
} as const satisfies Prisma.EventSelect;

type EventFactsRow = Prisma.EventGetPayload<{
  select: typeof eventFactsSelect;
}>;

export const holdersOf = (
  event: EventFactsRow,
  status: ParticipationStatus,
): string[] =>
  event.participations
    .filter((participation) => participation.status === status)
    .map((participation) => participation.userId);

export const mapEventFacts = (event: EventFactsRow): EventFacts => {
  const { freeSpots } = occupancyOf({
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    externalOccupiedSpots: event.externalOccupiedSpots,
    approvedCount: holdersOf(event, ParticipationStatus.APPROVED).length,
  });
  return {
    id: event.id,
    status: event.status,
    visibility: event.visibility,
    groupId: event.groupId,
    inviteToken: event.inviteToken,
    startAt: event.startAt,
    endAt: event.endAt,
    approvalMode: event.approvalMode,
    organizerIds: [
      event.organizerId,
      ...event.coOrganizers.map((coOrganizer) => coOrganizer.id),
    ],
    freeSpots,
    isHidden: event.isHidden,
    allowsSubstitutes: event.allowsSubstitutes,
    maxSubstitutes: event.maxSubstitutes,
    substituteCount: holdersOf(event, ParticipationStatus.WAITLISTED).length,
  };
};

export const listInclude = {
  activity: true,
  level: true,
  organizer: { select: { name: true } },
  // Whether it is promoted; nothing else of the promotion.
  promotion: { select: { id: true } },
  group: { select: { id: true, name: true, visibility: true, status: true } },
  // Since when it is topped, to know whether it still is.
  topping: { select: { createdAt: true } },
  _count: {
    select: {
      participations: { where: { status: { in: LIST_TAKEN_STATUSES } } },
    },
  },
};

// Where the event goes on a map (ADR-0033): a public address where it is, a
// hidden one only in the middle of its grid cell.
const mapPosition = (
  event: Pick<
    PrismaEvent,
    'isAddressPublic' | 'locationLatitude' | 'locationLongitude'
  >,
): Pick<EventListItem, 'latitude' | 'longitude' | 'approximateRadiusM'> => {
  if (event.locationLatitude == null || event.locationLongitude == null) {
    return { latitude: null, longitude: null, approximateRadiusM: null };
  }
  const latitude = event.locationLatitude.toNumber();
  const longitude = event.locationLongitude.toNumber();
  if (event.isAddressPublic) {
    return { latitude, longitude, approximateRadiusM: null };
  }
  const area = approximatePosition(latitude, longitude);
  return {
    latitude: area.latitude,
    longitude: area.longitude,
    approximateRadiusM: area.radiusM,
  };
};

export const mapPrismaEventToListItem = (
  event: PrismaEvent & {
    activity: PrismaActivity;
    level: PrismaLevel | null;
    organizer: { name: string };
    group: Pick<PrismaGroup, 'id' | 'name' | 'visibility' | 'status'> | null;
    promotion: { id: string } | null;
    topping: { createdAt: Date } | null;
    _count: { participations: number };
  },
  distanceKm: number | null = null,
  now: Date = new Date(),
): EventListItem => ({
  id: event.id,
  title: event.title,
  imageUrl: event.imageUrl,
  startAt: event.startAt,
  endAt: event.endAt,
  venueType: event.venueType,
  isAddressPublic: event.isAddressPublic,
  // A hidden address may be someone's home: neither the name of the
  // place nor its exact position leaves the server.
  placeName: event.isAddressPublic ? event.locationPlaceName : null,
  district: event.locationDistrict,
  city: event.locationCity,
  level: event.level?.name ?? null,
  ...mapPosition(event),
  distanceKm,
  activity: {
    id: event.activity.id,
    name: event.activity.name,
    icon: event.activity.icon,
    defaultMinParticipants: event.activity.defaultMinParticipants,
    defaultMaxParticipants: event.activity.defaultMaxParticipants,
  },
  minParticipants: event.minParticipants,
  maxParticipants: event.maxParticipants,
  takenCount: event._count.participations + event.externalOccupiedSpots,
  organizerId: event.organizerId,
  organizerName: event.organizer.name,
  // A private or cancelled group has no public page to link to.
  group:
    event.group && isPubliclyVisible(event.group)
      ? { id: event.group.id, name: event.group.name }
      : null,
  contributionAmount:
    event.contributionAmount === null ? null : Number(event.contributionAmount),
  isHidden: event.isHidden,
  // ADR-0034: paid promotion is labelled for everyone who sees it.
  isPromoted: event.promotion !== null,
  // ADR-0037: topped, while published and until the event starts.
  isTopped: isToppedAt(
    {
      status: event.status,
      startAt: event.startAt,
      toppedAt: event.topping?.createdAt ?? null,
    },
    now,
  ),
  visibility: event.visibility,
});

// The address is all-or-nothing (CHECK in the migration), so one column
// decides whether there is one.
export const mapLocation = (event: PrismaEvent): EventLocation | null =>
  event.locationStreet !== null &&
  event.locationCity !== null &&
  event.locationPostalCode !== null &&
  event.locationCountry !== null
    ? {
        street: event.locationStreet,
        city: event.locationCity,
        postalCode: event.locationPostalCode,
        country: event.locationCountry,
        placeName: event.locationPlaceName,
        latitude: event.locationLatitude?.toNumber() ?? null,
        longitude: event.locationLongitude?.toNumber() ?? null,
      }
    : null;

export const mapPrismaEventToDomain = (
  event: PrismaEventWithRelations,
): Event => ({
  id: event.id,
  title: event.title,
  description: event.description,
  equipment: event.equipment,
  imageUrl: event.imageUrl,
  status: event.status,
  visibility: event.visibility,
  venueType: event.venueType,
  isAddressPublic: event.isAddressPublic,
  startAt: event.startAt,
  endAt: event.endAt,
  publishedAt: event.publishedAt,
  createdAt: event.createdAt,
  minParticipants: event.minParticipants,
  maxParticipants: event.maxParticipants,
  contributionAmount: event.contributionAmount?.toNumber() ?? null,
  contributionNote: event.contributionNote,
  contact: event.contact,
  externalChatUrl: event.externalChatUrl,
  accessNote: event.accessNote,
  location: mapLocation(event),
  activity: {
    id: event.activity.id,
    name: event.activity.name,
    icon: event.activity.icon,
    defaultMinParticipants: event.activity.defaultMinParticipants,
    defaultMaxParticipants: event.activity.defaultMaxParticipants,
  },
  approvalMode: event.approvalMode,
  allowsSubstitutes: event.allowsSubstitutes,
  maxSubstitutes: event.maxSubstitutes,
  organizerId: event.organizerId,
  cancellationReason: event.cancellationReason?.name ?? null,
  cancellationNote: event.cancellationNote,
  isHidden: event.isHidden,
  hiddenReason: event.hiddenReason,
  externalGroups: event.externalGroups.map(({ gender, age, count }) => ({
    gender,
    age,
    count,
  })),
  ...occupancyOf({
    minParticipants: event.minParticipants,
    maxParticipants: event.maxParticipants,
    externalOccupiedSpots: event.externalOccupiedSpots,
    approvedCount: event._count.participations,
  }),
});
