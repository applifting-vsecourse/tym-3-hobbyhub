// The text search of the public list against a real PostgreSQL, because its
// diacritics folding and its rule "a private venue is never found" live in SQL.
// Like event-schema.spec.ts it only runs on request:
//   DB_TESTS=1 pnpm backend test event-list-search
// Every case runs in a transaction that is rolled back.
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  GroupStatus,
  GroupVisibility,
  Prisma,
  VenueType,
} from '@/generated/prisma/client';
import { EventListPage, EventListRanges } from './domain/event';
import { EventListRepository } from './repositories/event-list.repository';
import { EventRepository } from './repositories/event.repository';

// ADR-0022: hidden means since when and why (CHECK event_hidden_all_or_nothing).
const HIDDEN = {
  isHidden: true,
  hiddenAt: new Date('2030-01-01T00:00:00Z'),
  hiddenReason: 'Skryto správcem v testu.',
} as const;

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

class Rollback extends Error {}

// A word no real event contains, so the cases only see their own events.
const MARK = 'zqxmark';
const NOW = new Date('2029-12-31T00:00:00Z');

describeDb('public event list search', () => {
  const prisma = new PrismaService();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // Creates events from `overrides` in a transaction, runs `check` with a
  // repository on that transaction, then rolls everything back.
  // `activity` picks one of the three activities created for the case; it is
  // also handed to `check`, to filter by. `inGroup` puts the event in the
  // group created for the case; `setup` names the organizer and that group.
  type EventOverride = Partial<Prisma.EventUncheckedCreateInput> & {
    activity?: 0 | 1 | 2;
    inGroup?: boolean;
  };
  const withEvents = async (
    overrides: EventOverride[],
    check: (
      repository: EventListRepository,
      ids: string[],
      activityIds: string[],
      events: EventRepository,
    ) => Promise<void>,
    setup: {
      organizerName?: string;
      groupName?: string;
      groupVisibility?: GroupVisibility;
      groupStatus?: GroupStatus;
    } = {},
  ): Promise<void> => {
    try {
      await prisma.$transaction(async (tx) => {
        const suffix = Math.random().toString(36).slice(2);
        const user = await tx.user.create({
          data: {
            id: `test-${suffix}`,
            name: setup.organizerName ?? 'Test User',
            email: `test-${suffix}@example.com`,
            emailVerified: true,
            createdAt: NOW,
            updatedAt: NOW,
          },
        });
        const category = await tx.activityCategory.create({
          data: {
            name: `cat-${suffix}`,
            icon: `cat-${suffix}`,
            order: Math.floor(Math.random() * 2_000_000_000),
          },
        });
        const activityIds: string[] = [];
        for (const [index, name] of ['Šachy', 'Tenis', 'Florbal'].entries()) {
          const activity = await tx.activity.create({
            data: {
              name: `${name} ${suffix}`,
              icon: `icon-${index}`,
              categoryId: category.id,
              defaultMinParticipants: 2,
              defaultMaxParticipants: 10,
            },
          });
          activityIds.push(activity.id);
        }
        const group = await tx.group.create({
          data: {
            name: setup.groupName ?? `Skupina ${suffix}`,
            description: 'Test',
            activityId: activityIds[0],
            visibility: setup.groupVisibility,
            status: setup.groupStatus,
          },
        });
        const ids: string[] = [];
        for (const [
          index,
          { activity, inGroup, ...override },
        ] of overrides.entries()) {
          const start = new Date(`2030-01-0${index + 1}T18:00:00Z`);
          const event = await tx.event.create({
            data: {
              title: `${MARK} akce ${index}`,
              description: 'Test',
              status: EventStatus.PUBLISHED,
              venueType: VenueType.PLACE,
              isAddressPublic: true,
              startAt: start,
              endAt: new Date(start.getTime() + 2 * 3600 * 1000),
              minParticipants: 4,
              maxParticipants: 8,
              fillDeadlineHours: 3,
              locationStreet: 'Ulice 1',
              locationCity: 'Praha',
              locationPostalCode: '11000',
              locationCountry: 'Česko',
              activityId: activityIds[activity ?? 0],
              organizerId: user.id,
              groupId: inGroup ? group.id : null,
              ...override,
            },
          });
          ids.push(event.id);
        }
        await check(
          new EventListRepository(tx as unknown as PrismaService),
          ids,
          activityIds,
          new EventRepository(tx as unknown as PrismaService),
        );
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  };

  const search = (
    repository: EventListRepository,
    filter: EventListRanges & {
      search?: string;
      location?: string;
      activityIds?: string[];
      dateFrom?: string;
      dateTo?: string;
    },
  ): Promise<string[]> =>
    repository
      .getUpcomingPublicEvents(
        NOW,
        { limit: 50, offset: 0 },
        { ...filter, activityIds: filter.activityIds ?? [] },
      )
      .then((page) => page.items.map((item) => item.id));

  it('filters by the day the event starts, in Prague time', async () => {
    await withEvents(
      [
        // 00:30 on 2 January in Prague, still 1 January in UTC.
        {
          startAt: new Date('2030-01-01T23:30:00Z'),
          endAt: new Date('2030-01-02T01:00:00Z'),
        },
        {
          startAt: new Date('2030-01-05T18:00:00Z'),
          endAt: new Date('2030-01-05T20:00:00Z'),
        },
      ],
      async (repository, [early, late]) => {
        const mine = (ids: string[]): string[] =>
          ids.filter((id) => [early, late].includes(id));
        expect(
          mine(
            await search(repository, {
              dateFrom: '2030-01-02',
              dateTo: '2030-01-02',
            }),
          ),
        ).toEqual([early]);
        expect(
          mine(await search(repository, { dateFrom: '2030-01-03' })),
        ).toEqual([late]);
        expect(
          mine(await search(repository, { dateTo: '2030-01-04' })),
        ).toEqual([early]);
      },
    );
  });

  it('narrows by price, duration, capacity and free seats', async () => {
    const start = (day: number): Date => new Date(`2030-01-0${day}T18:00:00Z`);
    const hours = (day: number, h: number): Date =>
      new Date(start(day).getTime() + h * 3600 * 1000);
    await withEvents(
      [
        // free, 2 hours, holds 8, has room
        { startAt: start(1), endAt: hours(1, 2) },
        // 150 CZK, 4 hours, holds 12, full through people outside the app
        {
          startAt: start(2),
          endAt: hours(2, 4),
          contributionAmount: 150,
          maxParticipants: 12,
          externalOccupiedSpots: 12,
        },
        // 500 CZK, 1 hour, holds 4
        {
          startAt: start(3),
          endAt: hours(3, 1),
          contributionAmount: 500,
          minParticipants: 2,
          maxParticipants: 4,
        },
      ],
      async (repository, [free, full, small]) => {
        const found = async (filter: EventListRanges): Promise<string[]> =>
          (await search(repository, { search: MARK, ...filter })).sort();
        const ids = (...list: string[]): string[] => list.sort();
        expect(await found({ priceTo: 0 })).toEqual(ids(free));
        expect(await found({ priceFrom: 100, priceTo: 200 })).toEqual(
          ids(full),
        );
        expect(await found({ priceFrom: 150 })).toEqual(ids(full, small));
        expect(
          await found({ durationHoursFrom: 2, durationHoursTo: 4 }),
        ).toEqual(ids(free, full));
        expect(await found({ durationHoursTo: 1 })).toEqual(ids(small));
        expect(await found({ capacityFrom: 8, capacityTo: 12 })).toEqual(
          ids(free, full),
        );
        expect(await found({ onlyWithFreeSpots: true })).toEqual(
          ids(free, small),
        );
        expect(await found({ onlyWithFreeSpots: false })).toEqual(
          ids(free, full, small),
        );
        expect(await found({ priceFrom: 1000 })).toEqual([]);
      },
    );
  });

  it('finds a part of the title, ignoring case and diacritics', async () => {
    await withEvents(
      [{ title: `${MARK} Čtvrteční FLORBAL` }],
      async (repository, [id]) => {
        expect(
          await search(repository, { search: `${MARK} ctvrtecni` }),
        ).toEqual([id]);
        expect(await search(repository, { search: 'florb' })).toContain(id);
        expect(await search(repository, { search: `${MARK} jiný` })).toEqual(
          [],
        );
      },
    );
  });

  it('needs every word to match, each in any field', async () => {
    await withEvents(
      [{ locationCity: 'Praha' }, { locationCity: 'Brno' }],
      async (repository, [praha, brno]) => {
        // "sachy" is the activity, "praha" the city: two different columns.
        const found = await search(repository, {
          search: `sachy ${MARK} praha`,
        });
        expect(found).toContain(praha);
        expect(found).not.toContain(brno);
        expect(
          await search(repository, { search: 'sachy zzzneexistuje' }),
        ).toEqual([]);
      },
    );
  });

  it('finds the events of an organizer by a part of the name', async () => {
    await withEvents(
      [
        {},
        { visibility: 'PRIVATE' },
        { visibility: 'GROUP_ONLY', inGroup: true },
      ],
      async (repository, [open, privateEvent, groupOnly]) => {
        for (const text of ['pepa novak', 'novák', 'PEPA', 'Novák']) {
          const found = await search(repository, { search: text });
          expect(found).toContain(open);
          // The search never shows what the list would not.
          expect(found).not.toContain(privateEvent);
          expect(found).not.toContain(groupOnly);
        }
        expect(await search(repository, { search: `${MARK} pepa` })).toEqual([
          open,
        ]);
      },
      { organizerName: 'Pepa Novák' },
    );
  });

  it('finds the events of a group by its name, with the titles that match', async () => {
    await withEvents(
      [{ inGroup: true }, { title: `${MARK} Volejbal v parku` }, {}],
      async (repository, [ofGroup, byTitle, other]) => {
        const found = await search(repository, {
          search: `${MARK} volejbal`,
        });
        expect(found.sort()).toEqual([ofGroup, byTitle].sort());
        expect(found).not.toContain(other);
        expect(
          await search(repository, { search: `${MARK} STREDECNI` }),
        ).toEqual([ofGroup]);
      },
      { groupName: 'Středeční volejbal' },
    );
  });

  it.each([
    ['private', { groupVisibility: GroupVisibility.PRIVATE }],
    ['cancelled', { groupStatus: GroupStatus.CANCELLED }],
  ])(
    'does not find a public event by the name of its %s group',
    async (_label, group) => {
      await withEvents(
        [{ inGroup: true }],
        async (repository, [ofGroup]) => {
          expect(
            await search(repository, { search: `${MARK} STREDECNI` }),
          ).not.toContain(ofGroup);
        },
        { groupName: 'Středeční volejbal', ...group },
      );
    },
  );

  it('finds the activity by its name', async () => {
    await withEvents([{}], async (repository, [id]) => {
      expect(await search(repository, { search: 'sachy' })).toContain(id);
    });
  });

  it('finds a place by city and district, partially', async () => {
    await withEvents(
      [{ locationCity: 'Brno', locationDistrict: 'Brno-Žabovřesky' }, {}],
      async (repository, [brno, praha]) => {
        const found = await search(repository, { location: 'zabov' });
        expect(found).toContain(brno);
        expect(found).not.toContain(praha);
      },
    );
  });

  it('never finds a place by its name when its address is hidden', async () => {
    await withEvents(
      [
        {
          isAddressPublic: false,
          locationPlaceName: `${MARK} U Nováků doma`,
        },
        { locationPlaceName: `${MARK} Sokolovna` },
      ],
      async (repository, [privateVenue, publicVenue]) => {
        const found = await search(repository, { location: `${MARK}` });
        expect(found).toContain(publicVenue);
        expect(found).not.toContain(privateVenue);
        expect(
          await search(repository, { search: 'novaku doma' }),
        ).not.toContain(privateVenue);
      },
    );
  });

  it('keeps hidden, unpublished and finished events out', async () => {
    await withEvents(
      [
        {},
        HIDDEN,
        { status: EventStatus.DRAFT },
        {
          startAt: new Date('2020-01-01T18:00:00Z'),
          endAt: new Date('2020-01-01T20:00:00Z'),
        },
      ],
      async (repository, [visible, ...others]) => {
        const found = await search(repository, { search: MARK });
        expect(found).toEqual([visible]);
        expect(found).not.toEqual(expect.arrayContaining(others));
      },
    );
  });

  it('combines the text and place with one or more activities', async () => {
    await withEvents(
      [
        { activity: 0, locationCity: 'Praha' },
        { activity: 1, locationCity: 'Praha' },
        { activity: 2, locationCity: 'Praha' },
        { activity: 0, locationCity: 'Brno' },
        { activity: 1, locationCity: 'Brno', title: 'Jiný název' },
      ],
      async (
        repository,
        [chess, tennis, floorball, chessBrno, other],
        [a, b],
      ) => {
        const text = { search: MARK };
        // One activity leaves out the others, in every city.
        expect(await search(repository, { ...text, activityIds: [a] })).toEqual(
          [chess, chessBrno],
        );
        // Several activities are alternatives.
        expect(
          await search(repository, { ...text, activityIds: [a, b] }),
        ).toEqual([chess, tennis, chessBrno]);
        // Together with the place.
        expect(
          await search(repository, {
            ...text,
            location: 'prah',
            activityIds: [a, b],
          }),
        ).toEqual([chess, tennis]);
        expect(
          await search(repository, {
            ...text,
            location: 'brn',
            activityIds: [b],
          }),
        ).toEqual([]);
        // Without the text only the activity and place decide; `other` has no MARK.
        expect(
          await search(repository, { location: 'brn', activityIds: [b] }),
        ).toEqual([other]);
        expect([floorball]).toHaveLength(1);
      },
    );
  });

  it('reports the total of the filtered list, not of the page', async () => {
    await withEvents(
      [{ activity: 0 }, { activity: 0 }, { activity: 1 }],
      async (repository, [first], [a]) => {
        const page = await repository.getUpcomingPublicEvents(
          NOW,
          { limit: 1, offset: 0 },
          { activityIds: [a], search: MARK, location: 'prah' },
        );
        expect(page.total).toBe(2);
        expect(page.items.map((item) => item.id)).toEqual([first]);
      },
    );
  });

  describe('saving the position of an event', () => {
    const create = async (
      events: EventRepository,
      seed: { organizerId: string; activityId: string },
      position: { latitude?: number; longitude?: number },
    ): Promise<string> => {
      const event = await events.createPublishedEvent(
        {
          title: `${MARK} nová akce`,
          visibility: 'PUBLIC',
          inviteToken: null,
          activityId: seed.activityId,
          description: 'Test',
          isAddressPublic: true,
          startAt: new Date('2030-02-01T18:00:00Z'),
          endAt: new Date('2030-02-01T20:00:00Z'),
          location: {
            street: 'Chabařovická 4',
            city: 'Praha',
            postalCode: '18200',
            country: 'Česko',
            ...position,
          },
          minParticipants: 2,
          maxParticipants: 4,
          externalOccupiedSpots: 0,
          approvalMode: 'MANUAL',
          allowsSubstitutes: true,
          maxSubstitutes: null,
          organizerId: seed.organizerId,
          publishedAt: NOW,
        },
        null,
      );
      return event!.id;
    };

    it('stores the position of a picked address and reads it back', async () => {
      await withEvents(
        [{}],
        async (repository, [existing], [activityId], events) => {
          const organizerId = (await events.getEventById(existing as string))
            ?.organizerId as string;
          const id = await create(
            events,
            { organizerId, activityId: activityId as string },
            { latitude: 50.129712, longitude: 14.442123 },
          );

          const { location } = (await events.getEventById(id)) ?? {};
          expect(location?.latitude).toBeCloseTo(50.129712, 6);
          expect(location?.longitude).toBeCloseTo(14.442123, 6);
          // And the event is found by distance from there.
          const page = await repository.getUpcomingPublicEvents(
            NOW,
            { limit: 50, offset: 0 },
            {
              activityIds: [],
              search: MARK,
              near: { latitude: 50.13, longitude: 14.44 },
            },
          );
          expect(
            page.items.find((item) => item.id === id)?.distanceKm,
          ).toBeLessThan(1);
        },
      );
    });

    it('stores an address typed by hand without a position', async () => {
      await withEvents(
        [{}],
        async (_repository, [existing], [activityId], events) => {
          const organizerId = (await events.getEventById(existing as string))
            ?.organizerId as string;
          const id = await create(
            events,
            { organizerId, activityId: activityId as string },
            {},
          );

          const { location } = (await events.getEventById(id)) ?? {};
          expect(location?.latitude).toBeNull();
          expect(location?.longitude).toBeNull();
        },
      );
    });
  });

  // Only events within the radius of a picked place; online events and
  // events without a position are left out, the second kind counted.
  describe('within a radius', () => {
    const around = { latitude: 50.0875, longitude: 14.4213, radiusKm: 10 };
    const inRadius = (
      repository: EventListRepository,
      radiusKm: number,
    ): Promise<EventListPage> =>
      repository.getUpcomingPublicEvents(
        NOW,
        { limit: 50, offset: 0 },
        { activityIds: [], search: MARK, around: { ...around, radiusKm } },
      );

    it('keeps the events inside the radius, nearest first', async () => {
      await withEvents(
        [
          // Brno, about 185 km away.
          { locationLatitude: 49.1951, locationLongitude: 16.6068 },
          // Vinohrady, about 2 km away.
          { locationLatitude: 50.0755, locationLongitude: 14.4378 },
        ],
        async (repository, [brno, vinohrady]) => {
          const small = await inRadius(repository, 10);
          expect(small.items.map((item) => item.id)).toEqual([vinohrady]);
          expect(small.total).toBe(1);
          const large = await inRadius(repository, 200);
          expect(large.items.map((item) => item.id)).toEqual([vinohrady, brno]);
        },
      );
    });

    it('leaves out events without a position and says how many', async () => {
      await withEvents(
        [
          {},
          { locationLatitude: 50.0755, locationLongitude: 14.4378 },
          {
            // ADR-0033: a hidden address counts by its approximate position.
            isAddressPublic: false,
            locationLatitude: 50.0875,
            locationLongitude: 14.4213,
          },
        ],
        async (repository, [, vinohrady, hidden]) => {
          const page = await inRadius(repository, 10);
          expect(page.items.map((item) => item.id).sort()).toEqual(
            [vinohrady, hidden].sort(),
          );
          expect(page.withoutLocationCount).toBe(1);
        },
      );
    });

    it('has no count without a radius', async () => {
      await withEvents([{}], async (repository) => {
        const page = await repository.getUpcomingPublicEvents(
          NOW,
          { limit: 50, offset: 0 },
          { activityIds: [], search: MARK },
        );
        expect(page.withoutLocationCount).toBeUndefined();
      });
    });
  });

  describe('sorted by distance', () => {
    // Staroměstské náměstí in Prague.
    const near = { latitude: 50.0875, longitude: 14.4213 };
    const nearest = (repository: EventListRepository): Promise<EventListPage> =>
      repository.getUpcomingPublicEvents(
        NOW,
        { limit: 50, offset: 0 },
        { activityIds: [], search: MARK, near },
      );

    it('puts the nearest first and reports the distance', async () => {
      await withEvents(
        [
          // Brno, the earliest start.
          { locationLatitude: 49.1951, locationLongitude: 16.6068 },
          // Vinohrady, about 2 km away.
          { locationLatitude: 50.0755, locationLongitude: 14.4378 },
          // Plzeň.
          { locationLatitude: 49.7384, locationLongitude: 13.3736 },
        ],
        async (repository, [brno, vinohrady, plzen]) => {
          const page = await nearest(repository);
          expect(page.items.map((item) => item.id)).toEqual([
            vinohrady,
            plzen,
            brno,
          ]);
          const [first, second, third] = page.items.map(
            (item) => item.distanceKm ?? NaN,
          );
          expect(first).toBeGreaterThan(1.5);
          expect(first).toBeLessThan(2.5);
          expect(second).toBeGreaterThan(80);
          expect(second).toBeLessThan(100);
          expect(third).toBeGreaterThan(180);
          expect(third).toBeLessThan(195);
        },
      );
    });

    it('puts events without coordinates last, with no distance', async () => {
      await withEvents(
        [{}, { locationLatitude: 49.1951, locationLongitude: 16.6068 }],
        async (repository, [noCoordinates, brno]) => {
          const page = await nearest(repository);
          expect(page.items.map((item) => item.id)).toEqual([
            brno,
            noCoordinates,
          ]);
          expect(page.items[1].distanceKm).toBeNull();
        },
      );
    });

    // ADR-0033: the distance to a hidden address is the distance to the middle
    // of its grid cell, the point the map shows; never to the exact place.
    it('measures a hidden address from its approximate position', async () => {
      await withEvents(
        [
          {
            isAddressPublic: false,
            locationLatitude: near.latitude,
            locationLongitude: near.longitude,
          },
        ],
        async (repository) => {
          const [item] = (await nearest(repository)).items;
          expect(item.latitude).toBeCloseTo(50.085, 6);
          expect(item.longitude).toBeCloseTo(14.414063, 6);
          expect(item.approximateRadiusM).toBe(800);
          // From Staroměstské náměstí to the middle of its cell, not zero.
          expect(item.distanceKm).toBeGreaterThan(0.5);
          expect(item.distanceKm).toBeLessThan(0.7);
        },
      );
    });

    it('sends the coordinates of a public venue and no distance without a position', async () => {
      await withEvents(
        [{ locationLatitude: 50.0755, locationLongitude: 14.4378 }],
        async (repository) => {
          const page = await repository.getUpcomingPublicEvents(
            NOW,
            { limit: 50, offset: 0 },
            { activityIds: [], search: MARK },
          );
          expect(page.items[0].latitude).toBeCloseTo(50.0755, 4);
          expect(page.items[0].longitude).toBeCloseTo(14.4378, 4);
          expect(page.items[0].distanceKm).toBeNull();
        },
      );
    });
  });
});
