import { PrismaService } from '@/core/prisma/prisma.service';
import { Activity, Event, Level, Prisma } from '@/generated/prisma/client';
import { EventDetail } from '@/modules/event/domain/event';
import { EventRepository, mapPrismaEventToListItem } from './event.repository';

const anEvent = (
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

describe('mapPrismaEventToListItem', () => {
  it('counts people brought by the organizer as taken seats', () => {
    expect(mapPrismaEventToListItem(anEvent()).takenCount).toBe(6);
  });

  it('keeps only the approximate place', () => {
    const item = mapPrismaEventToListItem(
      anEvent({ locationStreet: 'Chabařovická 1' } as Partial<Event>),
    );

    expect(item).toMatchObject({
      placeName: 'ZŠ Kobylisy',
      district: 'Praha 8',
      city: 'Praha',
    });
    expect(item).not.toHaveProperty('locationStreet');
    expect(item).not.toHaveProperty('locationLatitude');
  });

  // A hidden address may be someone's home.
  it('neither names nor exactly locates a place whose address is hidden', () => {
    const item = mapPrismaEventToListItem(
      anEvent({
        isAddressPublic: false,
        locationLatitude: new Prisma.Decimal(50.13),
        locationLongitude: new Prisma.Decimal(14.45),
      } as Partial<Event>),
    );

    // ADR-0033: only the middle of its grid cell, with the area around it.
    expect(item).toMatchObject({
      isAddressPublic: false,
      placeName: null,
      latitude: 50.135,
      longitude: 14.445313,
      approximateRadiusM: 800,
      district: 'Praha 8',
    });
  });

  it('locates a public address exactly', () => {
    const item = mapPrismaEventToListItem(
      anEvent({
        isAddressPublic: true,
        locationLatitude: new Prisma.Decimal(50.13),
        locationLongitude: new Prisma.Decimal(14.45),
      } as Partial<Event>),
    );

    expect(item).toMatchObject({
      latitude: 50.13,
      longitude: 14.45,
      approximateRadiusM: null,
    });
  });

  it('has no position without coordinates, hidden or not', () => {
    const item = mapPrismaEventToListItem(
      anEvent({
        isAddressPublic: false,
        locationLatitude: null,
        locationLongitude: null,
      } as Partial<Event>),
    );

    expect(item).toMatchObject({
      latitude: null,
      longitude: null,
      approximateRadiusM: null,
    });
  });

  it('has no level when the organizer did not set one', () => {
    expect(mapPrismaEventToListItem(anEvent({}, 0, null)).level).toBeNull();
  });

  // A row on a large screen says who runs the event and what a seat costs.
  it('names the organizer, a public group and the contribution', () => {
    const item = mapPrismaEventToListItem({
      ...anEvent({
        contributionAmount: new Prisma.Decimal(150),
      } as Partial<Event>),
      group: {
        id: 'g1',
        name: 'Florbal Kobylisy',
        visibility: 'PUBLIC',
        status: 'ACTIVE',
      },
    });

    expect(item).toMatchObject({
      organizerName: 'Jana Nováková',
      group: { id: 'g1', name: 'Florbal Kobylisy' },
      contributionAmount: 150,
    });
  });

  it('does not name a private group', () => {
    const item = mapPrismaEventToListItem({
      ...anEvent(),
      group: {
        id: 'g1',
        name: 'Tajný klub',
        visibility: 'PRIVATE',
        status: 'ACTIVE',
      },
    });

    expect(item.group).toBeNull();
    expect(item.contributionAmount).toBeNull();
  });
});

describe('EventRepository', () => {
  // The conditions themselves are SQL and are covered against a real database
  // in event-list-search.spec.ts; here the repository's own work is checked.
  const setup = (
    pageIds: string[],
    total: number,
    events: Parameters<typeof mapPrismaEventToListItem>[0][] = [],
  ): {
    queryRaw: jest.Mock;
    findMany: jest.Mock;
    repository: EventRepository;
  } => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce(pageIds.map((id) => ({ id })))
      .mockResolvedValueOnce([{ total: BigInt(total) }]);
    const findMany = jest.fn().mockResolvedValue(events);
    const prisma = {
      event: { findMany },
      $queryRaw: queryRaw,
    } as unknown as PrismaService;
    return { queryRaw, findMany, repository: new EventRepository(prisma) };
  };

  const sqlValues = (call: unknown[]): unknown[] =>
    call.slice(1).flatMap((value) => {
      const nested = (value as { values?: unknown[] } | null)?.values;
      return nested ? sqlValues([null, ...nested]) : [value];
    });

  it('returns the events in the order of the page, with the total of all matches', async () => {
    const { repository } = setup(['e2', 'e1'], 57, [
      anEvent({ id: 'e1' }),
      anEvent({ id: 'e2' }),
    ]);

    const page = await repository.getUpcomingPublicEvents(new Date(), {
      limit: 20,
      offset: 0,
    });

    expect(page.items.map((item) => item.id)).toEqual(['e2', 'e1']);
    expect(page.total).toBe(57);
  });

  it('loads only the events of the page, and none for an empty page', async () => {
    const { repository, findMany } = setup([], 0);

    const page = await repository.getUpcomingPublicEvents(new Date(), {
      limit: 20,
      offset: 100,
    });

    expect(page).toEqual({ items: [], total: 0 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: [] } } }),
    );
  });

  it('passes the page, the activities and the folded words as bound values', async () => {
    const { repository, queryRaw } = setup([], 0);

    await repository.getUpcomingPublicEvents(
      new Date(),
      { limit: 20, offset: 40 },
      { activityIds: ['a1', 'a2'], search: ' Šachy Brno ', location: 'Žabo' },
    );

    // The page query and the count share one condition.
    expect(queryRaw).toHaveBeenCalledTimes(2);
    const values = sqlValues(queryRaw.mock.calls[0] as unknown[]);
    expect(values).toEqual(
      expect.arrayContaining(['a1', 'a2', 'sachy', 'brno', 'zabo', 20, 40]),
    );
  });
});

describe('EventRepository.getShowableEventById', () => {
  it('looks at anything but drafts and hidden events, the service decides who sees it', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = { event: { findFirst } } as unknown as PrismaService;

    await expect(
      new EventRepository(prisma).getShowableEventById('e1'),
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

    const detail = await new EventRepository(prisma).getShowableEventById('e1');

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

    const detail = await new EventRepository(prisma).getShowableEventById('e1');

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
      return new EventRepository(prisma).getShowableEventById('e1');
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

describe('EventRepository.getShowableEventSeatFacts', () => {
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
      new EventRepository(prisma).getShowableEventSeatFacts('e1', 'u1'),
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
    const repository = new EventRepository(prisma);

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

describe('EventRepository.getEventFacts', () => {
  const row = {
    id: 'e1',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    groupId: null,
    startAt: new Date('2030-01-01T18:00:00Z'),
    endAt: new Date('2030-01-01T20:00:00Z'),
    approvalMode: 'MANUAL',
    minParticipants: 4,
    maxParticipants: 5,
    externalOccupiedSpots: 2,
    organizerId: 'organizer',
    coOrganizers: [{ id: 'co-organizer' }],
    allowsSubstitutes: true,
    maxSubstitutes: null,
    participations: [{ userId: 'u1', status: 'APPROVED' }],
  };

  // The organizer runs a hidden or private event too.
  it('reads the event whatever its visibility', async () => {
    const findUnique = jest.fn().mockResolvedValue(row);
    const prisma = { event: { findUnique } } as unknown as PrismaService;

    await expect(
      new EventRepository(prisma).getEventFacts('e1'),
    ).resolves.toEqual({
      id: 'e1',
      status: 'PUBLISHED',
      visibility: 'PUBLIC',
      groupId: null,
      startAt: row.startAt,
      endAt: row.endAt,
      approvalMode: 'MANUAL',
      organizerIds: ['organizer', 'co-organizer'],
      freeSpots: 2,
      allowsSubstitutes: true,
      maxSubstitutes: null,
      substituteCount: 0,
    });
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'e1' } }),
    );
  });

  it('is null for an event that does not exist', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const prisma = { event: { findUnique } } as unknown as PrismaService;

    await expect(
      new EventRepository(prisma).getEventFacts('e1'),
    ).resolves.toBeNull();
  });
});

describe('EventRepository: guarded writes', () => {
  const now = new Date('2029-12-31T10:00:00Z');
  // Where the fake transaction ends: after the write, which is all these tests look at.
  const STOP = 'transaction ended after the write';
  const edit = {
    maxParticipants: 8,
    externalOccupiedSpots: 0,
  } as Parameters<EventRepository['updateEvent']>[1];

  // The groups outside the app the event has, and their writes.
  const externalGroupsTx = (
    calls: string[],
    stored: { gender: 'MALE' | 'FEMALE'; age: number; count: number }[],
  ): Record<string, jest.Mock> => ({
    findMany: jest.fn(() => {
      calls.push('groups');
      return Promise.resolve(stored);
    }),
    deleteMany: jest.fn(() => {
      calls.push('delete groups');
      return Promise.resolve({ count: stored.length });
    }),
    createMany: jest.fn(() => {
      calls.push('create groups');
      return Promise.resolve({ count: 1 });
    }),
  });

  // A transaction whose calls are recorded in order.
  const setup = (
    count: number,
  ): { calls: string[]; repository: EventRepository } => {
    const calls: string[] = [];
    const tx = {
      $queryRaw: jest.fn(() => {
        calls.push('lock');
        return Promise.resolve([]);
      }),
      participation: {
        count: jest.fn(() => {
          calls.push('count');
          return Promise.resolve(0);
        }),
      },
      eventExternalGroup: externalGroupsTx(calls, []),
      event: {
        updateMany: jest.fn(() => {
          calls.push('write');
          return Promise.resolve({ count });
        }),
        // The seats before the edit are read under the lock; reading
        // the saved event afterwards ends the test.
        findUniqueOrThrow: jest.fn((args: { select?: object }) => {
          if (args.select && 'minParticipants' in args.select) {
            calls.push('seats');
            return Promise.resolve({
              minParticipants: 2,
              maxParticipants: 8,
              externalOccupiedSpots: 0,
            });
          }
          return Promise.reject(new Error(STOP));
        }),
      },
    };
    const prisma = {
      $transaction: (work: (tx: unknown) => Promise<unknown>) => work(tx),
    } as unknown as PrismaService;
    return { calls, repository: new EventRepository(prisma) };
  };

  it('locks the event before counting seats and writing an edit', async () => {
    const { calls, repository } = setup(1);

    await expect(repository.updateEvent('e1', edit, now)).rejects.toThrow(STOP);

    expect(calls).toEqual(['lock', 'count', 'seats', 'groups', 'write']);
  });

  // Groups sent with an edit replace the event's after the write.
  it('replaces the groups outside the app after writing an edit', async () => {
    const { calls, repository } = setup(1);

    await expect(
      repository.updateEvent(
        'e1',
        {
          ...edit,
          externalOccupiedSpots: 3,
          externalGroups: [{ gender: 'MALE', age: 25, count: 3 }],
        },
        now,
      ),
    ).rejects.toThrow(STOP);

    expect(calls).toEqual([
      'lock',
      'count',
      'seats',
      'write',
      'delete groups',
      'create groups',
    ]);
  });

  it('locks the event before writing a cancellation', async () => {
    const { calls, repository } = setup(1);

    await expect(
      repository.cancelEvent('e1', { cancellationReasonId: 'r1' }, now),
    ).rejects.toThrow(STOP);

    expect(calls).toEqual(['lock', 'write']);
  });

  it('reports a cancellation that matched no event', async () => {
    const { repository } = setup(0);

    await expect(
      repository.cancelEvent('e1', { cancellationReasonId: 'r1' }, now),
    ).resolves.toEqual({ ok: false, violation: 'EVENT_NOT_CANCELLABLE' });
  });

  describe('updateExternalOccupiedSpots', () => {
    // Four approved people on an event of at most eight.
    const setupSpots = (
      count: number,
      storedGroups: Parameters<typeof externalGroupsTx>[1] = [],
    ): {
      calls: string[];
      repository: EventRepository;
      updateMany: jest.Mock;
    } => {
      const calls: string[] = [];
      const findUniqueOrThrow = jest
        .fn()
        // The free seats before the write, then the maximum.
        .mockResolvedValueOnce({
          minParticipants: 2,
          maxParticipants: 8,
          externalOccupiedSpots: 4,
        })
        .mockResolvedValueOnce({ maxParticipants: 8, externalOccupiedSpots: 4 })
        .mockRejectedValue(new Error(STOP));
      const updateMany = jest.fn(() => {
        calls.push('write');
        return Promise.resolve({ count });
      });
      const tx = {
        $queryRaw: jest.fn(() => {
          calls.push('lock');
          return Promise.resolve([]);
        }),
        participation: {
          count: jest.fn(() => {
            calls.push('count');
            return Promise.resolve(4);
          }),
        },
        eventExternalGroup: externalGroupsTx(calls, storedGroups),
        event: { updateMany, findUniqueOrThrow },
      };
      const prisma = {
        $transaction: (work: (tx: unknown) => Promise<unknown>) => work(tx),
      } as unknown as PrismaService;
      return { calls, repository: new EventRepository(prisma), updateMany };
    };

    it('locks the event before counting seats and writing', async () => {
      const { calls, repository } = setupSpots(1);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          { externalOccupiedSpots: 4 },
          now,
        ),
      ).rejects.toThrow(STOP);

      expect(calls).toEqual(['lock', 'count', 'groups', 'write']);
    });

    // Another organizer described more people meanwhile.
    it('refuses fewer seats than the stored groups hold, writing nothing', async () => {
      const { calls, repository } = setupSpots(1, [
        { gender: 'MALE', age: 25, count: 3 },
      ]);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          { externalOccupiedSpots: 2 },
          now,
        ),
      ).resolves.toEqual({
        ok: false,
        violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
      });
      expect(calls).not.toContain('write');
    });

    // Groups alone never undo a number changed meanwhile.
    it('checks groups sent alone against the seats under the lock and keeps them', async () => {
      const { calls, repository, updateMany } = setupSpots(1);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          { externalGroups: [{ gender: 'MALE', age: 25, count: 4 }] },
          now,
        ),
      ).rejects.toThrow(STOP);
      expect(calls).toEqual([
        'lock',
        'count',
        'write',
        'delete groups',
        'create groups',
      ]);
      // The four seats the locked event has, not a number from the client.
      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { externalOccupiedSpots: 4 } }),
      );
    });

    it('refuses groups sent alone that the seats under the lock cannot hold', async () => {
      const { calls, repository } = setupSpots(1);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          { externalGroups: [{ gender: 'MALE', age: 25, count: 5 }] },
          now,
        ),
      ).resolves.toEqual({
        ok: false,
        violation: 'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
      });
      expect(calls).not.toContain('write');
    });

    it('checks and writes the groups that come along instead', async () => {
      const { calls, repository } = setupSpots(1, [
        { gender: 'MALE', age: 25, count: 3 },
      ]);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          {
            externalOccupiedSpots: 2,
            externalGroups: [{ gender: 'FEMALE', age: 30, count: 2 }],
          },
          now,
        ),
      ).rejects.toThrow(STOP);
      expect(calls).toEqual([
        'lock',
        'count',
        'write',
        'delete groups',
        'create groups',
      ]);
    });

    it('refuses more outside seats than the approved leave, writing nothing', async () => {
      const { calls, repository } = setupSpots(1);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          { externalOccupiedSpots: 5 },
          now,
        ),
      ).resolves.toEqual({ ok: false, violation: 'MAX_BELOW_OCCUPIED' });
      expect(calls).not.toContain('write');
    });

    it('reports an event that started or closed meanwhile', async () => {
      const { repository } = setupSpots(0);

      await expect(
        repository.updateExternalOccupiedSpots(
          'e1',
          { externalOccupiedSpots: 1 },
          now,
        ),
      ).resolves.toEqual({ ok: false, violation: 'EVENT_NOT_CHANGEABLE' });
    });
  });
});
