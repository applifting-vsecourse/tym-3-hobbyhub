// The numbers of the statistics against a real PostgreSQL. They stand next to
// the participants page, so both must count the same people. On request:
//   DB_TESTS=1 pnpm backend test event-statistics-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { EventStatisticsRepository } from './repositories/event-statistics.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('EventStatisticsRepository: the seat counts', () => {
  const prisma = new PrismaService();
  const now = new Date('2029-12-31T10:00:00Z');
  const created = {
    eventIds: [] as string[],
    userIds: [] as string[],
    categoryIds: [] as string[],
  };

  afterEach(async () => {
    // Everything else goes with the event or with its people.
    await prisma.event.deleteMany({ where: { id: { in: created.eventIds } } });
    await prisma.user.deleteMany({ where: { id: { in: created.userIds } } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: created.categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: created.categoryIds } },
    });
    created.eventIds = [];
    created.userIds = [];
    created.categoryIds = [];
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const random = (): string => Math.random().toString(36).slice(2);

  const aUser = async (): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name: 'Test',
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    created.userIds.push(user.id);
    return user.id;
  };

  const anEvent = async (organizerId: string): Promise<string> => {
    const category = await prisma.activityCategory.create({
      data: {
        name: `cat-${random()}`,
        icon: `cat-${random()}`,
        order: Math.floor(Math.random() * 2_000_000_000),
      },
    });
    created.categoryIds.push(category.id);
    const event = await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: 'PUBLISHED',
        approvalMode: 'MANUAL',
        venueType: 'PLACE',
        startAt: new Date('2030-01-10T18:00:00Z'),
        endAt: new Date('2030-01-10T20:00:00Z'),
        minParticipants: 2,
        maxParticipants: 8,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activity: {
          create: {
            name: `act-${random()}`,
            icon: 'florbal',
            categoryId: category.id,
            defaultMinParticipants: 2,
            defaultMaxParticipants: 4,
          },
        },
        organizer: { connect: { id: organizerId } },
      },
    });
    created.eventIds.push(event.id);
    return event.id;
  };

  const repository = new EventStatisticsRepository(prisma);
  const blocks = new UserBlockVisibility(prisma);

  // Asked and got a seat; `hasLeft` gave it back, or a block took it.
  const aParticipant = async (
    eventId: string,
    { hasLeft }: { hasLeft: boolean },
  ): Promise<string> => {
    const userId = await aUser();
    await prisma.participationRequest.create({
      data: {
        eventId,
        userId,
        status: 'APPROVED',
        requestedAt: now,
        decidedAt: now,
      },
    });
    await prisma.participation.create({
      data: {
        eventId,
        userId,
        status: hasLeft ? 'CANCELLED' : 'APPROVED',
        ...(hasLeft && {
          cancelledAt: now,
          cancellationMessage: 'Onemocněl jsem, promiňte.',
        }),
      },
    });
    return userId;
  };

  it('do not show that a participant blocked the organizer', async () => {
    const organizerId = await aUser();
    const eventId = await anEvent(organizerId);
    await aParticipant(eventId, { hasLeft: false });
    await aParticipant(eventId, { hasLeft: true });
    const blockerId = await aParticipant(eventId, { hasLeft: true });
    await prisma.userBlock.create({
      data: { blockerId, blockedId: organizerId, source: 'USER' },
    });

    await expect(
      repository.getSeatCounts(eventId, await blocks.hiddenFor(organizerId)),
    ).resolves.toEqual({ requested: 2, approved: 2, cancelled: 1 });
  });

  it('count everyone when nobody is blocked', async () => {
    const organizerId = await aUser();
    const eventId = await anEvent(organizerId);
    await aParticipant(eventId, { hasLeft: false });
    await aParticipant(eventId, { hasLeft: true });

    await expect(
      repository.getSeatCounts(eventId, await blocks.hiddenFor(organizerId)),
    ).resolves.toEqual({ requested: 2, approved: 2, cancelled: 1 });
  });
});
