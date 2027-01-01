import { PrismaService } from '@/core/prisma/prisma.service';
import { anEvent } from '@/test/event-row';
import { EventListRepository } from './event-list.repository';
import { mapPrismaEventToListItem } from './event.mapper';

describe('EventListRepository', () => {
  // The conditions themselves are SQL and are covered against a real database
  // in event-list-search.spec.ts; here the repository's own work is checked.
  const setup = (
    pageIds: string[],
    total: number,
    events: Parameters<typeof mapPrismaEventToListItem>[0][] = [],
  ): {
    queryRaw: jest.Mock;
    findMany: jest.Mock;
    repository: EventListRepository;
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
    return { queryRaw, findMany, repository: new EventListRepository(prisma) };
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
