// Database constraints from the domain model (CHECK, unique). They need a real
// PostgreSQL with the migrations applied, which CI does not start, so the suite
// only runs on request:  DB_TESTS=1 pnpm backend test event-schema
//
// Every case runs in a transaction that is rolled back, so the database the
// test points at (DATABASE_URL) is left exactly as it was.
//
// The suite builds PrismaService by hand, outside Nest's config loading, so
// DATABASE_URL has to come from .env here. Variables already set (CI) win.
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import {
  EventStatus,
  ParticipationStatus,
  Prisma,
  User,
  VenueType,
} from '@/generated/prisma/client';
import {
  EVENT_IMAGE_MAX_LENGTH,
  EVENT_MAX_SUBSTITUTES_MAX,
  EVENT_MAX_SUBSTITUTES_MIN,
  EXTERNAL_GROUP_AGE_MAX,
  EXTERNAL_GROUP_AGE_MIN,
  EXTERNAL_GROUP_COUNT_MAX,
  EXTERNAL_GROUP_COUNT_MIN,
} from './domain/event';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

class Rollback extends Error {}

describeDb('event schema constraints', () => {
  const prisma = new PrismaService();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // Runs `work` in a transaction and always rolls it back. Resolves when
  // `work` succeeds, rejects with the database error when it violates a rule.
  const inRolledBackTransaction = async (
    work: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ): Promise<void> => {
    try {
      await prisma.$transaction(async (tx) => {
        await work(tx);
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
  };

  const baseEvent = async (
    tx: Prisma.TransactionClient,
  ): Promise<{ user: User; data: Prisma.EventUncheckedCreateInput }> => {
    const now = new Date();
    const user = await tx.user.create({
      data: {
        id: `test-${Math.random().toString(36).slice(2)}`,
        name: 'Test User',
        email: `test-${Math.random().toString(36).slice(2)}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    const category = await tx.activityCategory.create({
      data: {
        name: `cat-${Math.random().toString(36).slice(2)}`,
        icon: `cat-${Math.random().toString(36).slice(2)}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    const activity = await tx.activity.create({
      data: {
        name: `act-${Math.random().toString(36).slice(2)}`,
        icon: 'florbal',
        categoryId: category.id,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
      },
    });
    const start = new Date('2030-01-01T18:00:00Z');
    const data = {
      title: 'Test',
      description: 'Test',
      venueType: VenueType.PLACE,
      startAt: start,
      endAt: new Date(start.getTime() + 2 * 3600 * 1000),
      minParticipants: 4,
      maxParticipants: 8,
      fillDeadlineHours: 3,
      locationStreet: 'Ulice 1',
      locationCity: 'Praha',
      locationPostalCode: '11000',
      locationCountry: 'Česko',
      activityId: activity.id,
      organizerId: user.id,
    };
    return { user, data };
  };

  it('accepts a valid event and organizer participation', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { user, data } = await baseEvent(tx);
      const event = await tx.event.create({ data });
      await tx.participation.create({
        data: {
          eventId: event.id,
          userId: user.id,
          status: ParticipationStatus.APPROVED,
        },
      });
    });
  });

  it.each([
    ['event_end_after_start', { endAt: new Date('2029-01-01T00:00:00Z') }],
    ['event_min_lte_max', { minParticipants: 9, maxParticipants: 8 }],
    ['event_external_spots_non_negative', { externalOccupiedSpots: -1 }],
    ['event_external_spots_lte_max', { externalOccupiedSpots: 9 }],
    ['event_location_all_or_nothing', { locationCity: null }],
    [
      'event_location_all_or_nothing',
      {
        locationStreet: null,
        locationCity: null,
        locationPostalCode: null,
        locationCountry: null,
        locationPlaceName: 'Klubovna',
      },
    ],
    ['event_coordinates_together', { locationLatitude: 50.08 }],
    [
      'event_coordinates_range',
      { locationLatitude: 91, locationLongitude: 14.4 },
    ],
    [
      'event_coordinates_range',
      { locationLatitude: 50.08, locationLongitude: -181 },
    ],
    ['event_title_length', { title: '  ab ' }],
    ['event_description_not_blank', { description: '   ' }],
    ['event_contribution_non_negative', { contributionAmount: -1 }],
    ['event_contribution_note_with_amount', { contributionNote: 'na místě' }],
    [
      'event_online_has_no_location',
      { venueType: VenueType.ONLINE, onlineUrl: 'https://meet.example.com/x' },
    ],
    [
      'event_online_url_only_online',
      { onlineUrl: 'https://meet.example.com/x' },
    ],
    // An online event has no address to make public.
    [
      'event_online_address_not_public',
      {
        venueType: VenueType.ONLINE,
        onlineUrl: 'https://meet.example.com/x',
        isAddressPublic: true,
        locationStreet: null,
        locationCity: null,
        locationPostalCode: null,
        locationCountry: null,
      },
    ],
  ])('rejects %s', async (constraint, override) => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { data } = await baseEvent(tx);
        await tx.event.create({ data: { ...data, ...override } });
      }),
    ).rejects.toThrow(constraint);
  });

  // The VARCHAR(500) column and the event_cancellation_note_length CHECK say the
  // same thing, and the column fires first, so this cannot tell them apart.
  it.each([
    [500, true],
    [501, false],
  ])(
    'a cancellation note of %i characters is accepted: %s',
    async (length, ok) => {
      const write = inRolledBackTransaction(async (tx) => {
        const { data } = await baseEvent(tx);
        await tx.event.create({
          data: { ...data, cancellationNote: 'x'.repeat(length) },
        });
      });
      if (ok) await write;
      else await expect(write).rejects.toThrow();
    },
  );

  it('accepts an online event without an address', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      await tx.event.create({
        data: {
          ...data,
          venueType: VenueType.ONLINE,
          onlineUrl: 'https://meet.example.com/x',
          locationStreet: null,
          locationCity: null,
          locationPostalCode: null,
          locationCountry: null,
        },
      });
    });
  });

  // A new event has an address without a map; geocoding adds both
  // coordinates later, never one of them.
  it('accepts an address with both coordinates and without any', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      await tx.event.create({ data });
      await tx.event.create({
        data: { ...data, locationLatitude: 50.08, locationLongitude: 14.43 },
      });
    });
  });

  // The photo of an event is an id or a WebP data URL of at most 2 MB;
  // the column keeps the same limit as the API (`EVENT_IMAGE_MAX_LENGTH`).
  it('takes a photo of exactly the longest length and refuses one character more', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      await tx.event.create({
        data: { ...data, imageUrl: 'a'.repeat(EVENT_IMAGE_MAX_LENGTH) },
      });
    });
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { data } = await baseEvent(tx);
        await tx.event.create({
          data: { ...data, imageUrl: 'a'.repeat(EVENT_IMAGE_MAX_LENGTH + 1) },
        });
      }),
    ).rejects.toThrow(/event_image_url_length/);
  });

  // ADR-0039: the groups of people outside the app.
  it('takes groups outside the app at the edges of their ranges, and deletes them with the event', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      const event = await tx.event.create({
        data: { ...data, externalOccupiedSpots: 4 },
      });
      await tx.eventExternalGroup.createMany({
        data: [
          {
            eventId: event.id,
            gender: 'MALE',
            age: EXTERNAL_GROUP_AGE_MIN,
            count: EXTERNAL_GROUP_COUNT_MIN,
          },
          {
            eventId: event.id,
            gender: 'FEMALE',
            age: EXTERNAL_GROUP_AGE_MAX,
            count: EXTERNAL_GROUP_COUNT_MAX,
          },
        ],
      });
      await tx.event.delete({ where: { id: event.id } });
      await expect(
        tx.eventExternalGroup.count({ where: { eventId: event.id } }),
      ).resolves.toBe(0);
    });
  });

  it.each([
    ['event_external_group_count_range', { age: 25, count: 0 }],
    [
      'event_external_group_count_range',
      { age: 25, count: EXTERNAL_GROUP_COUNT_MAX + 1 },
    ],
    [
      'event_external_group_age_range',
      { age: EXTERNAL_GROUP_AGE_MIN - 1, count: 1 },
    ],
    [
      'event_external_group_age_range',
      { age: EXTERNAL_GROUP_AGE_MAX + 1, count: 1 },
    ],
  ])(
    'refuses a group outside the app against %s',
    async (constraint, group) => {
      await expect(
        inRolledBackTransaction(async (tx) => {
          const { data } = await baseEvent(tx);
          const event = await tx.event.create({ data });
          await tx.eventExternalGroup.create({
            data: { eventId: event.id, gender: 'MALE', ...group },
          });
        }),
      ).rejects.toThrow(new RegExp(constraint));
    },
  );

  it('accepts a contribution with a note', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      await tx.event.create({
        data: { ...data, contributionAmount: 80, contributionNote: 'na místě' },
      });
    });
  });

  // ADR-0051
  it('takes substitutes on a new event, with no limit or one within the range', async () => {
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      const event = await tx.event.create({ data });
      expect(event).toMatchObject({
        allowsSubstitutes: true,
        maxSubstitutes: null,
      });
      for (const maxSubstitutes of [
        EVENT_MAX_SUBSTITUTES_MIN,
        EVENT_MAX_SUBSTITUTES_MAX,
      ]) {
        await tx.event.update({
          where: { id: event.id },
          data: { maxSubstitutes },
        });
      }
    });
  });

  it.each([EVENT_MAX_SUBSTITUTES_MIN - 1, EVENT_MAX_SUBSTITUTES_MAX + 1])(
    'refuses a maximum of %i substitutes',
    async (maxSubstitutes) => {
      await expect(
        inRolledBackTransaction(async (tx) => {
          const { data } = await baseEvent(tx);
          await tx.event.create({ data: { ...data, maxSubstitutes } });
        }),
      ).rejects.toThrow('event_max_substitutes_range');
    },
  );

  it('keeps the waitlist position in step with the status', async () => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { user, data } = await baseEvent(tx);
        const event = await tx.event.create({ data });
        await tx.participation.create({
          data: {
            eventId: event.id,
            userId: user.id,
            status: ParticipationStatus.WAITLISTED,
          },
        });
      }),
    ).rejects.toThrow('participation_waitlist_position');

    await expect(
      inRolledBackTransaction(async (tx) => {
        const { user, data } = await baseEvent(tx);
        const event = await tx.event.create({ data });
        await tx.participation.create({
          data: {
            eventId: event.id,
            userId: user.id,
            status: ParticipationStatus.APPROVED,
            waitlistPosition: 1,
          },
        });
      }),
    ).rejects.toThrow('participation_waitlist_position');
  });

  // ADR-0035
  it('keeps an invite link to private events', async () => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { data } = await baseEvent(tx);
        await tx.event.create({ data: { ...data, inviteToken: 'secret' } });
      }),
    ).rejects.toThrow('event_invite_token_private_only');
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      await tx.event.create({
        data: { ...data, visibility: 'PRIVATE', inviteToken: 'secret' },
      });
    });
  });

  it('keeps a private event out of groups', async () => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { data } = await baseEvent(tx);
        const group = await tx.group.create({
          data: {
            name: 'Test',
            description: 'Test',
            activityId: data.activityId,
          },
        });
        await tx.event.create({
          data: { ...data, visibility: 'PRIVATE', groupId: group.id },
        });
      }),
    ).rejects.toThrow('event_private_without_group');
  });

  it('requires a deadline for an invitation', async () => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { user, data } = await baseEvent(tx);
        const event = await tx.event.create({ data });
        await tx.participation.create({
          data: {
            eventId: event.id,
            userId: user.id,
            status: ParticipationStatus.INVITED,
          },
        });
      }),
    ).rejects.toThrow('participation_invited_has_offer');
  });

  it('keeps the opens of a day in one row and never at zero', async () => {
    const day = new Date('2030-01-20T00:00:00Z');
    await inRolledBackTransaction(async (tx) => {
      const { data } = await baseEvent(tx);
      const event = await tx.event.create({ data });
      await tx.eventDailyViews.create({
        data: { eventId: event.id, day, views: 1 },
      });
      await tx.event.delete({ where: { id: event.id } });
      expect(
        await tx.eventDailyViews.count({ where: { eventId: event.id } }),
      ).toBe(0);
    });
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { data } = await baseEvent(tx);
        const event = await tx.event.create({ data });
        await tx.eventDailyViews.create({
          data: { eventId: event.id, day, views: 0 },
        });
      }),
    ).rejects.toThrow('event_daily_views_positive');
  });

  it('lets a person join an event only once', async () => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const { user, data } = await baseEvent(tx);
        const event = await tx.event.create({
          data: { ...data, status: EventStatus.PUBLISHED },
        });
        const participation = {
          eventId: event.id,
          userId: user.id,
          status: ParticipationStatus.APPROVED,
        };
        await tx.participation.create({ data: participation });
        await tx.participation.create({ data: participation });
      }),
    ).rejects.toThrow();
  });

  it.each([
    ['user_home_location_all_or_nothing', { homeLatitude: 50.08 }],
    [
      'user_temporary_location_all_or_nothing',
      { temporaryCity: 'Brno', temporaryLocationValidUntil: new Date() },
    ],
  ])('rejects a partial user address (%s)', async (constraint, override) => {
    await expect(
      inRolledBackTransaction(async (tx) => {
        const now = new Date();
        await tx.user.create({
          data: {
            id: `test-${Math.random().toString(36).slice(2)}`,
            name: 'Test User',
            email: `test-${Math.random().toString(36).slice(2)}@example.com`,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
            ...override,
          },
        });
      }),
    ).rejects.toThrow(constraint);
  });
});
