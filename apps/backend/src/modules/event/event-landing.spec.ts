// The landing rows against a real PostgreSQL, because what each row
// picks, and in which order, lives in SQL. Like event-list-search.spec.ts it
// only runs on request:
//   DB_TESTS=1 pnpm backend test event-landing
// Every case runs in a transaction that is rolled back.
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  VenueType,
} from '@/generated/prisma/client';
import { LandingEventSelection } from './domain/event';
import { EventLandingRepository } from './repositories/event-landing.repository';
import { EventListRepository } from './repositories/event-list.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

class Rollback extends Error {}

// Far ahead of any real event, so the cases only see their own.
const NOW = new Date('2039-06-01T10:00:00Z');
const HOUR = 3600 * 1000;

type Fixture = {
  landing: EventLandingRepository;
  repository: EventListRepository;
  tx: Prisma.TransactionClient;
  organizer: string;
  viewer: string;
  friend: string;
  event: (
    override?: Partial<Prisma.EventUncheckedCreateInput>,
  ) => Promise<string>;
  seat: (
    eventId: string,
    userId: string,
    status?: ParticipationStatus,
  ) => Promise<void>;
};

describeDb('landing rows', () => {
  const prisma = new PrismaService();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const withFixture = async (
    check: (fixture: Fixture) => Promise<void>,
  ): Promise<void> => {
    try {
      await prisma.$transaction(async (tx) => {
        const suffix = Math.random().toString(36).slice(2);
        const person = async (name: string): Promise<string> =>
          (
            await tx.user.create({
              data: {
                id: `${name}-${suffix}`,
                name: `${name} ${suffix}`,
                email: `${name}-${suffix}@example.com`,
                emailVerified: true,
                createdAt: NOW,
                updatedAt: NOW,
              },
            })
          ).id;
        const [organizer, viewer, friend] = await Promise.all([
          person('org'),
          person('viewer'),
          person('friend'),
        ]);
        const category = await tx.activityCategory.create({
          data: {
            name: `cat-${suffix}`,
            icon: `cat-${suffix}`,
            order: Math.floor(Math.random() * 2_000_000_000),
          },
        });
        const activity = await tx.activity.create({
          data: {
            name: `Florbal ${suffix}`,
            icon: 'florbal',
            categoryId: category.id,
            defaultMinParticipants: 2,
            defaultMaxParticipants: 10,
          },
        });
        let index = 0;
        const event = async (
          override: Partial<Prisma.EventUncheckedCreateInput> = {},
        ): Promise<string> => {
          // One hour apart from two hours after NOW, unless told otherwise.
          const start = new Date(NOW.getTime() + (2 + index++) * HOUR);
          const created = await tx.event.create({
            data: {
              title: `landing ${index}`,
              description: 'Test',
              status: EventStatus.PUBLISHED,
              venueType: VenueType.PLACE,
              isAddressPublic: true,
              startAt: start,
              endAt: new Date(start.getTime() + 2 * HOUR),
              minParticipants: 2,
              maxParticipants: 4,
              locationStreet: 'Ulice 1',
              locationCity: 'Praha',
              locationPostalCode: '11000',
              locationCountry: 'Česko',
              activityId: activity.id,
              organizerId: organizer,
              ...override,
            },
          });
          return created.id;
        };
        const seat = async (
          eventId: string,
          userId: string,
          status: ParticipationStatus = ParticipationStatus.APPROVED,
        ): Promise<void> => {
          await tx.participation.create({
            data: {
              eventId,
              userId,
              status,
              // A waitlisted seat has its place in the queue (CHECK).
              waitlistPosition:
                status === ParticipationStatus.WAITLISTED ? 1 : null,
            },
          });
        };
        await check({
          landing: new EventLandingRepository(tx as unknown as PrismaService),
          repository: new EventListRepository(tx as unknown as PrismaService),
          tx,
          organizer,
          viewer,
          friend,
          event,
          seat,
        });
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  };

  const row = (
    landing: EventLandingRepository,
    selection: Partial<LandingEventSelection>,
    viewerId?: string,
  ): Promise<string[]> =>
    landing.getLandingEventIds(
      NOW,
      { order: 'soonest', limit: 20, ...selection },
      [],
      viewerId,
    );

  it('shows only events not started, with a free seat, not organized by the viewer', async () => {
    await withFixture(async ({ landing, event, seat, viewer, friend }) => {
      const open = await event();
      const full = await event({ minParticipants: 1, maxParticipants: 1 });
      await seat(full, friend);
      const started = await event({
        startAt: new Date(NOW.getTime() - HOUR),
        endAt: new Date(NOW.getTime() + HOUR),
      });
      const own = await event({ organizerId: viewer });
      const draft = await event({ status: EventStatus.DRAFT });

      const ids = await row(landing, {}, viewer);

      expect(ids).toContain(open);
      for (const id of [full, started, own, draft]) {
        expect(ids).not.toContain(id);
      }
    });
  });

  it('narrows the public list to "Last minute"', async () => {
    await withFixture(async ({ repository, event }) => {
      const soon = await event({
        startAt: new Date(NOW.getTime() + 3 * HOUR),
        endAt: new Date(NOW.getTime() + 5 * HOUR),
      });
      await event({
        startAt: new Date(NOW.getTime() + 5 * HOUR),
        endAt: new Date(NOW.getTime() + 7 * HOUR),
      });
      await event({
        startAt: new Date(NOW.getTime() - HOUR),
        endAt: new Date(NOW.getTime() + HOUR),
      });

      const page = await repository.getUpcomingPublicEvents(
        NOW,
        { limit: 50, offset: 0 },
        { activityIds: [], startsWithinHours: 4 },
      );

      expect(page.items.map((item) => item.id)).toEqual([soon]);
      expect(page.total).toBe(1);
    });
  });

  it('matches the city ignoring case and spaces', async () => {
    await withFixture(async ({ landing, event }) => {
      const brno = await event({ locationCity: ' BRNO ' });
      await event({ locationCity: 'Praha' });

      expect(await row(landing, { city: 'brno' })).toEqual([brno]);
    });
  });

  it('counts the events of each day in Prague and names the first few', async () => {
    await withFixture(async ({ landing, event, seat, viewer, friend }) => {
      const at = (iso: string): { startAt: Date; endAt: Date } => ({
        startAt: new Date(iso),
        endAt: new Date(new Date(iso).getTime() + HOUR),
      });
      const evening = await event(at('2039-06-01T17:00:00Z'));
      const noon = await event(at('2039-06-01T12:00:00Z'));
      await event(at('2039-06-01T18:00:00Z'));
      const full = await event({
        ...at('2039-06-01T11:00:00Z'),
        minParticipants: 1,
        maxParticipants: 1,
      });
      await seat(full, friend);
      await event({ ...at('2039-06-02T12:00:00Z'), organizerId: viewer });
      // 23:30 on 2 June in UTC is already 3 June in Prague.
      const pastMidnight = await event(at('2039-06-02T23:30:00Z'));
      await event(at('2039-06-04T12:00:00Z'));

      const days = await landing.getLandingDays(
        NOW,
        ['2039-06-01', '2039-06-02', '2039-06-03'],
        2,
        [],
        viewer,
      );

      expect(days).toEqual([
        { date: '2039-06-01', eventCount: 3, eventIds: [noon, evening] },
        { date: '2039-06-02', eventCount: 0, eventIds: [] },
        { date: '2039-06-03', eventCount: 1, eventIds: [pastMidnight] },
      ]);
    });
  });

  it('puts the fuller event first on "Top akce"', async () => {
    await withFixture(async ({ landing, event, seat, viewer, friend }) => {
      const empty = await event({ maxParticipants: 10 });
      const half = await event({ maxParticipants: 4 });
      await seat(half, viewer);
      await seat(half, friend);

      expect(await row(landing, { order: 'top' })).toEqual([half, empty]);
    });
  });

  it('lists the cities with events, most first, spelled as most spell them', async () => {
    await withFixture(async ({ landing, event }) => {
      await event({ locationCity: 'Brno' });
      await event({ locationCity: 'brno' });
      await event({ locationCity: 'Brno' });
      await event({ locationCity: 'Ostrava' });

      expect(await landing.getLandingCities(NOW, [], 10)).toEqual([
        { city: 'Brno', eventCount: 3 },
        { city: 'Ostrava', eventCount: 1 },
      ]);
    });
  });

  it("tells the viewer's own state", async () => {
    await withFixture(
      async ({ repository, tx, event, seat, viewer, friend }) => {
        const joined = await event();
        await seat(joined, viewer);
        const asked = await event({ organizerId: friend });
        await tx.participationRequest.create({
          data: { eventId: asked, userId: viewer, status: 'PENDING' },
        });

        const states = await repository.getViewerStates(
          [joined, asked],
          viewer,
        );
        expect(Object.fromEntries(states)).toEqual({
          [joined]: 'JOINED',
          [asked]: 'PENDING',
        });
      },
    );
  });
});
