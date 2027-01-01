import { PrismaService } from '@/core/prisma/prisma.service';
import { EventRepository } from './event.repository';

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
