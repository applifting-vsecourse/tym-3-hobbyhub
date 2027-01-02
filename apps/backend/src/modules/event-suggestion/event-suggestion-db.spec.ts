// The suggested events against a real PostgreSQL, because what is picked, and
// in which order, lives in SQL. Only on request:
//   DB_TESTS=1 pnpm backend test event-suggestion
// Every case runs in a transaction that is rolled back.
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  RequestStatus,
  VenueType,
} from '@/generated/prisma/client';
import {
  suggestedFrom,
  SuggestionSelection,
} from '@/modules/event-suggestion/domain/event-suggestion';
import { EventSuggestionRepository } from './repositories/event-suggestion.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

class Rollback extends Error {}

// Far ahead of any real event, so the cases only see their own.
const NOW = new Date('2039-06-01T10:00:00Z');
const HOUR = 3600 * 1000;
const PRAGUE = { latitude: 50.08, longitude: 14.43 };

type Fixture = {
  tx: Prisma.TransactionClient;
  organizer: string;
  viewer: string;
  football: string;
  tennis: string;
  yoga: string;
  /** An event starting so many hours after NOW. */
  event: (
    activityId: string,
    hours: number,
    override?: Partial<Prisma.EventUncheckedCreateInput>,
  ) => Promise<string>;
  suggest: (
    selection?: Partial<SuggestionSelection>,
    hidden?: string[],
  ) => Promise<string[]>;
};

describeDb('suggested events', () => {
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
        const person = async (name: string): Promise<string> => {
          const id = `${name}-${suffix}`;
          await tx.user.create({
            data: {
              id,
              name: id,
              email: `${id}@example.com`,
              emailVerified: true,
              createdAt: NOW,
              updatedAt: NOW,
            },
          });
          return id;
        };
        const organizer = await person('org');
        const viewer = await person('viewer');
        const category = await tx.activityCategory.create({
          data: {
            name: `cat-${suffix}`,
            icon: `cat-${suffix}`,
            order: Math.floor(Math.random() * 2_000_000_000),
          },
        });
        const activity = async (name: string): Promise<string> =>
          (
            await tx.activity.create({
              data: {
                name: `${name} ${suffix}`,
                icon: name,
                categoryId: category.id,
                defaultMinParticipants: 2,
                defaultMaxParticipants: 10,
              },
            })
          ).id;
        const repository = new EventSuggestionRepository(
          tx as unknown as PrismaService,
        );
        await check({
          tx,
          organizer,
          viewer,
          football: await activity('football'),
          tennis: await activity('tennis'),
          yoga: await activity('yoga'),
          event: async (activityId, hours, override = {}) => {
            const startAt = new Date(NOW.getTime() + hours * HOUR);
            const { id } = await tx.event.create({
              data: {
                title: `suggested ${hours}`,
                description: 'Test',
                status: EventStatus.PUBLISHED,
                venueType: VenueType.PLACE,
                isAddressPublic: true,
                startAt,
                endAt: new Date(startAt.getTime() + HOUR),
                minParticipants: 2,
                maxParticipants: 4,
                locationStreet: 'Ulice 1',
                locationCity: 'Praha',
                locationPostalCode: '11000',
                locationCountry: 'Česko',
                locationLatitude: PRAGUE.latitude,
                locationLongitude: PRAGUE.longitude,
                activityId,
                organizerId: organizer,
                ...override,
              },
            });
            return id;
          },
          suggest: async (selection = {}, hidden = []) =>
            (
              await repository.getSuggestedEvents(
                NOW,
                {
                  activityIds: [],
                  startsAfter: suggestedFrom(NOW),
                  limit: 3,
                  ...selection,
                },
                viewer,
                hidden,
              )
            ).map(({ id }) => id),
        });
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  };

  it('takes the soonest event of each activity before a second one of any', async () => {
    await withFixture(async ({ football, tennis, yoga, event, suggest }) => {
      const first = await event(football, 2);
      await event(football, 3);
      await event(football, 4);
      const later = await event(tennis, 50);
      const last = await event(yoga, 90);

      await expect(
        suggest({ activityIds: [football, tennis, yoga] }),
      ).resolves.toEqual([first, later, last]);
    });
  });

  it('fills up with more of the same activities, in the order they start', async () => {
    await withFixture(async ({ football, tennis, yoga, event, suggest }) => {
      const a = await event(football, 2);
      const b = await event(football, 3);
      await event(football, 60);
      const c = await event(tennis, 50);
      // Another activity never fills the gap.
      await event(yoga, 2);

      await expect(
        suggest({ activityIds: [football, tennis] }),
      ).resolves.toEqual([a, b, c]);
    });
  });

  it('without activities takes the soonest events of all', async () => {
    await withFixture(async ({ football, tennis, yoga, event, suggest }) => {
      const a = await event(football, 2);
      const b = await event(football, 3);
      const c = await event(tennis, 4);
      await event(yoga, 5);

      await expect(suggest()).resolves.toEqual([a, b, c]);
    });
  });

  it('leaves out what starts too soon to get to', async () => {
    await withFixture(async ({ football, event, suggest }) => {
      await event(football, 1);
      const inTime = await event(football, 1.5);

      await expect(suggest()).resolves.toEqual([inTime]);
    });
  });

  it('keeps to the radius', async () => {
    await withFixture(async ({ football, event, suggest }) => {
      const near = await event(football, 2);
      await event(football, 3, {
        locationCity: 'Brno',
        locationLatitude: 49.19,
        locationLongitude: 16.6,
      });
      await event(football, 4, {
        locationLatitude: null,
        locationLongitude: null,
      });

      await expect(
        suggest({ around: { ...PRAGUE, radiusKm: 25 } }),
      ).resolves.toEqual([near]);
    });
  });

  it('offers only what the person can still join', async () => {
    await withFixture(
      async ({ tx, organizer, viewer, football, event, suggest }) => {
        const open = await event(football, 20);
        await event(football, 2, { organizerId: viewer });
        await event(football, 3, { visibility: 'PRIVATE' });
        await event(football, 4, {
          isHidden: true,
          hiddenAt: NOW,
          hiddenReason: 'Skryto správcem v testu.',
        });
        const full = await event(football, 5, {
          minParticipants: 1,
          maxParticipants: 1,
        });
        await tx.participation.create({
          data: {
            eventId: full,
            userId: organizer,
            status: ParticipationStatus.APPROVED,
          },
        });
        const joined = await event(football, 6);
        await tx.participation.create({
          data: {
            eventId: joined,
            userId: viewer,
            status: ParticipationStatus.APPROVED,
          },
        });
        const asked = await event(football, 7);
        await tx.participationRequest.create({
          data: { eventId: asked, userId: viewer },
        });
        const refused = await event(football, 8);
        await tx.participationRequest.create({
          data: {
            eventId: refused,
            userId: viewer,
            status: RequestStatus.REJECTED,
            decidedAt: NOW,
          },
        });

        await expect(suggest()).resolves.toEqual([open]);
      },
    );
  });

  it('leaves out the events of people hidden from the viewer', async () => {
    await withFixture(async ({ organizer, football, event, suggest }) => {
      await event(football, 2);

      await expect(suggest({}, [organizer])).resolves.toEqual([]);
    });
  });
});
