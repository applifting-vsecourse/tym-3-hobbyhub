import { Activity, Event, Level } from '@/generated/prisma/client';
import { mapPrismaEventToListItem } from '@/modules/event/repositories/event.mapper';

// An event row with what the list cards load, for the specs of the repositories.
export const anEvent = (
  overrides: Partial<Event> = {},
  participations = 4,
  level: Level | null = {
    id: 'l1',
    name: 'Pokročilí',
    order: 3,
    isSkillLevel: true,
  },
): Parameters<typeof mapPrismaEventToListItem>[0] =>
  ({
    id: 'e1',
    title: 'Čtvrteční florbal',
    imageUrl: null,
    startAt: new Date('2026-10-22T17:00:00Z'),
    endAt: new Date('2026-10-22T19:00:00Z'),
    venueType: 'PLACE',
    isAddressPublic: true,
    locationPlaceName: 'ZŠ Kobylisy',
    locationDistrict: 'Praha 8',
    locationCity: 'Praha',
    minParticipants: 8,
    maxParticipants: 10,
    externalOccupiedSpots: 2,
    activity: {
      id: 'a1',
      name: 'Florbal',
      icon: 'florbal',
      defaultMinParticipants: 8,
      defaultMaxParticipants: 12,
    } as Activity,
    level,
    organizer: { name: 'Jana Nováková' },
    group: null,
    contributionAmount: null,
    _count: { participations },
    ...overrides,
  }) as Parameters<typeof mapPrismaEventToListItem>[0];
