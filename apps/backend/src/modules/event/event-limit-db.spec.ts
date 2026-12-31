// The limit of events without premium against a real PostgreSQL (ADR-0055),
// because it hangs on the lock that keeps two events published at once from
// both slipping under it. Like the schema specs it only runs on request:
//   DB_TESTS=1 pnpm backend test event-limit-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EventStatus, Prisma, VenueType } from '@/generated/prisma/client';
import { FREE_EVENTS_LIMIT } from '@/modules/event/domain/event-limit';
import { EventRepository } from './repositories/event.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const random = (): string => Math.random().toString(36).slice(2);

describeDb('the limit of events without premium', () => {
  const prisma = new PrismaService();
  const repository = new EventRepository(prisma);
  const now = new Date('2030-01-10T12:00:00Z');
  let organizerId: string;
  let otherId: string;
  let categoryId: string;
  let activityId: string;

  beforeEach(async () => {
    const [organizer, other] = await Promise.all(
      [0, 1].map(() =>
        prisma.user.create({
          data: {
            id: `test-${random()}`,
            name: 'Test',
            email: `test-${random()}@example.com`,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
          },
        }),
      ),
    );
    organizerId = organizer!.id;
    otherId = other!.id;
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${random()}`,
        icon: `cat-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    categoryId = category.id;
    const activity = await prisma.activity.create({
      data: {
        name: `act-${random()}`,
        icon: 'florbal',
        categoryId,
        defaultMinParticipants: 2,
        defaultMaxParticipants: 4,
      },
    });
    activityId = activity.id;
  });

  afterEach(async () => {
    await prisma.event.deleteMany({ where: { activityId } });
    await prisma.user.deleteMany({
      where: { id: { in: [organizerId, otherId] } },
    });
    await prisma.activity.deleteMany({ where: { categoryId } });
    await prisma.activityCategory.delete({ where: { id: categoryId } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const location = {
    street: 'Ulice 1',
    city: 'Praha',
    postalCode: '11000',
    country: 'Česko',
  };

  const publish = (
    limit: number | null,
  ): ReturnType<EventRepository['createPublishedEvent']> =>
    repository.createPublishedEvent(
      {
        title: 'Test',
        visibility: 'PUBLIC',
        inviteToken: null,
        activityId,
        description: 'Test',
        isAddressPublic: true,
        startAt: new Date('2030-02-01T18:00:00Z'),
        endAt: new Date('2030-02-01T20:00:00Z'),
        location,
        minParticipants: 2,
        maxParticipants: 4,
        externalOccupiedSpots: 0,
        approvalMode: 'MANUAL',
        allowsSubstitutes: true,
        maxSubstitutes: 3,
        organizerId,
        publishedAt: now,
      },
      limit,
    );

  const anEvent = async (
    override: Partial<Prisma.EventUncheckedCreateInput> = {},
  ): Promise<void> => {
    await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: EventStatus.PUBLISHED,
        venueType: VenueType.PLACE,
        startAt: new Date('2030-01-20T18:00:00Z'),
        endAt: new Date('2030-01-20T20:00:00Z'),
        minParticipants: 2,
        maxParticipants: 4,
        locationStreet: location.street,
        locationCity: location.city,
        locationPostalCode: location.postalCode,
        locationCountry: location.country,
        activityId,
        organizerId,
        ...override,
      },
    });
  };

  const countMine = (): Promise<number> =>
    prisma.event.count({ where: { organizerId } });

  // The two ways an event is written, with the lock and without it.
  it.each([null, 3])(
    'keeps what the organizer set for substitutes, with the limit %s',
    async (limit) => {
      await expect(publish(limit)).resolves.toMatchObject({
        allowsSubstitutes: true,
        maxSubstitutes: 3,
      });
    },
  );

  it('lets one through of three published at once for the last place', async () => {
    for (let i = 1; i < FREE_EVENTS_LIMIT; i++) await anEvent();

    const results = await Promise.all([
      publish(FREE_EVENTS_LIMIT),
      publish(FREE_EVENTS_LIMIT),
      publish(FREE_EVENTS_LIMIT),
    ]);

    expect(results.filter((event) => event !== null)).toHaveLength(1);
    expect(await countMine()).toBe(FREE_EVENTS_LIMIT);
  });

  it('counts private events too, and leaves those over the limit alone', async () => {
    for (let i = 0; i < FREE_EVENTS_LIMIT + 2; i++) {
      await anEvent({ visibility: 'PRIVATE' });
    }

    await expect(publish(FREE_EVENTS_LIMIT)).resolves.toBeNull();
    expect(await countMine()).toBe(FREE_EVENTS_LIMIT + 2);
  });

  it('names the events that count, soonest first', async () => {
    const later = new Date('2030-01-25T18:00:00Z');
    const sooner = new Date('2030-01-15T18:00:00Z');
    await anEvent({
      title: 'Later',
      startAt: later,
      endAt: new Date('2030-01-25T20:00:00Z'),
      visibility: 'PRIVATE',
    });
    await anEvent({ title: 'Sooner', startAt: sooner });
    await anEvent({ status: EventStatus.CANCELLED, cancelledAt: now });
    await anEvent({ organizerId: otherId });

    await expect(repository.listEventsOn(organizerId, now)).resolves.toEqual([
      { id: expect.any(String) as string, title: 'Sooner', startAt: sooner },
      { id: expect.any(String) as string, title: 'Later', startAt: later },
    ]);
    await expect(repository.countEventsOn(organizerId, now)).resolves.toBe(2);
  });

  it('does not count what is over, called off, or someone else’s', async () => {
    const over = {
      startAt: new Date('2030-01-09T18:00:00Z'),
      endAt: new Date('2030-01-09T20:00:00Z'),
    };
    for (let i = 0; i < FREE_EVENTS_LIMIT; i++) {
      await anEvent(over);
      await anEvent({ status: EventStatus.CANCELLED, cancelledAt: now });
      await anEvent({
        organizerId: otherId,
        coOrganizers: { connect: { id: organizerId } },
      } as Partial<Prisma.EventUncheckedCreateInput>);
    }

    await expect(publish(FREE_EVENTS_LIMIT)).resolves.not.toBeNull();
  });

  it('publishes any number without a limit', async () => {
    for (let i = 0; i < FREE_EVENTS_LIMIT; i++) await anEvent();

    await expect(publish(null)).resolves.not.toBeNull();
  });
});
