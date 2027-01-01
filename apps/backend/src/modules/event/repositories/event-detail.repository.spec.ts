import { PrismaService } from '@/core/prisma/prisma.service';
import { Event, Prisma } from '@/generated/prisma/client';
import { EventDetail } from '@/modules/event/domain/event';
import { anEvent } from '@/test/event-row';
import { EventDetailRepository } from './event-detail.repository';

describe('EventDetailRepository.getShowableEventById', () => {
  it('looks at anything but drafts and hidden events, the service decides who sees it', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { event: { findFirst } } as unknown as PrismaService;

    await expect(
      new EventDetailRepository(prisma).getShowableEventById('e1'),
    ).resolves.toBeNull();

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'e1',
          status: { not: 'DRAFT' },
          isHidden: false,
        },
      }),
    );
  });

  it('exposes the organizer by name and keeps contact and address details out', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      ...anEvent(),
      description: 'Popis',
      equipment: 'Hokejka',
      contributionAmount: '80.00',
      status: 'PUBLISHED',
      approvalMode: 'MANUAL',
      organizer: { name: 'Jana Nováková' },
      participations: [{ user: { birthYear: 1990, gender: 'MALE' } }],
      externalGroups: [],
    });
    // Two revealed ratings, below what others may see.
    const $queryRaw = jest
      .fn()
      .mockResolvedValue([{ count: 2, publicAverage: null }]);
    const prisma = {
      event: { findFirst },
      participation: { count: jest.fn().mockResolvedValue(0) },
      $queryRaw,
    } as unknown as PrismaService;

    const detail = await new EventDetailRepository(prisma).getShowableEventById(
      'e1',
    );

    expect(detail).toMatchObject({
      organizerName: 'Jana Nováková',
      contributionAmount: 80,
      takenCount: 3,
      stats: null,
      rating: { count: null, average: null },
    });
    expect(detail).not.toHaveProperty('onlineUrl');
    expect(detail).not.toHaveProperty('locationStreet');
    expect(detail).not.toHaveProperty('locationLatitude');
    expect(JSON.stringify(detail)).not.toContain('birthYear');
  });

  // ADR-0039: the groups count in the stats, and stay with the organizers.
  it('counts the groups outside the app in the stats, without sending them', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      ...anEvent({ externalOccupiedSpots: 5 } as Partial<Event>),
      description: 'Popis',
      equipment: null,
      status: 'PUBLISHED',
      approvalMode: 'MANUAL',
      organizer: { name: 'Jana Nováková' },
      participations: [],
      externalGroups: [
        { gender: 'MALE', age: 25, count: 3 },
        { gender: 'FEMALE', age: 30, count: 2 },
      ],
    });
    const $queryRaw = jest
      .fn()
      .mockResolvedValue([{ count: 0, publicAverage: null }]);
    const prisma = {
      event: { findFirst },
      participation: { count: jest.fn().mockResolvedValue(0) },
      $queryRaw,
    } as unknown as PrismaService;

    const detail = await new EventDetailRepository(prisma).getShowableEventById(
      'e1',
    );

    expect(detail?.stats).toEqual({
      included: 5,
      total: 5,
      medianAge: 25,
      medianAgeIncluded: 5,
      gender: { male: 3, female: 2, unknown: 0 },
    });
    expect(detail).not.toHaveProperty('externalGroups');
  });

  // ADR-0029: the exact address goes to everyone only when the
  // organizer made it public (visibility matrix, "Přesná adresa").
  describe('the exact address', () => {
    const detailOf = async (
      isAddressPublic: boolean,
    ): Promise<EventDetail | null> => {
      const findFirst = jest.fn().mockResolvedValue({
        ...anEvent({ isAddressPublic } as Partial<Event>),
        description: 'Popis',
        equipment: null,
        contributionAmount: null,
        status: 'PUBLISHED',
        approvalMode: 'MANUAL',
        locationStreet: 'Chabařovická 4',
        locationPostalCode: '18200',
        locationCountry: 'Česko',
        locationLatitude: new Prisma.Decimal(50.13),
        locationLongitude: new Prisma.Decimal(14.45),
        organizer: { name: 'Jana Nováková' },
        participations: [],
        externalGroups: [],
      });
      // The detail also asks for the event's revealed ratings.
      const $queryRaw = jest
        .fn()
        .mockResolvedValue([{ count: 0, publicAverage: null }]);
      const prisma = {
        event: { findFirst },
        participation: { count: jest.fn().mockResolvedValue(0) },
        $queryRaw,
      } as unknown as PrismaService;
      return new EventDetailRepository(prisma).getShowableEventById('e1');
    };

    it('is in the detail when the organizer made it public', async () => {
      await expect(detailOf(true)).resolves.toMatchObject({
        location: {
          street: 'Chabařovická 4',
          city: 'Praha',
          postalCode: '18200',
          placeName: 'ZŠ Kobylisy',
          latitude: 50.13,
        },
      });
    });

    it('is not in the detail, nor the street anywhere in it, when hidden', async () => {
      const detail = await detailOf(false);

      // ADR-0033: only the middle of its grid cell, never the exact point.
      expect(detail).toMatchObject({
        location: null,
        placeName: null,
        latitude: 50.135,
        approximateRadiusM: 800,
      });
      expect(JSON.stringify(detail)).not.toContain('Chabařovická');
      expect(JSON.stringify(detail)).not.toContain('50.13,');
    });
  });
});

describe('EventDetailRepository.getShowableEventSeatFacts', () => {
  const row = {
    id: 'e1',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    groupId: null,
    startAt: new Date('2030-01-01T18:00:00Z'),
    endAt: new Date('2030-01-01T20:00:00Z'),
    approvalMode: 'AUTOMATIC',
    minParticipants: 4,
    maxParticipants: 5,
    externalOccupiedSpots: 2,
    organizerId: 'organizer',
    coOrganizers: [{ id: 'co-organizer' }],
    allowsSubstitutes: true,
    maxSubstitutes: null,
    participations: [
      { userId: 'u1', status: 'APPROVED' },
      { userId: 'u2', status: 'APPROVED' },
    ],
  };

  it('looks at the same events as the detail', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { event: { findFirst } } as unknown as PrismaService;

    await expect(
      new EventDetailRepository(prisma).getShowableEventSeatFacts('e1', 'u1'),
    ).resolves.toBeNull();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'e1',
          status: { not: 'DRAFT' },
          isHidden: false,
        },
      }),
    );
  });

  it('counts free seats like the occupancy and finds the person among the approved', async () => {
    const findFirst = jest.fn().mockResolvedValue(row);
    const prisma = { event: { findFirst } } as unknown as PrismaService;
    const repository = new EventDetailRepository(prisma);

    await expect(
      repository.getShowableEventSeatFacts('e1', 'u1'),
    ).resolves.toEqual({
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      startAt: row.startAt,
      endAt: row.endAt,
      approvalMode: 'AUTOMATIC',
      organizerIds: ['organizer', 'co-organizer'],
      freeSpots: 1,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
      hasSeat: true,
      isSubstitute: false,
    });
    await expect(
      repository.getShowableEventSeatFacts('e1', 'u3'),
    ).resolves.toMatchObject({ hasSeat: false });
  });
});
