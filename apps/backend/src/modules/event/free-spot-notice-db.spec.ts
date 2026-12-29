// The notices waiting for the end of the head start against a real PostgreSQL:
// taking one is a single statement, so none goes out twice. On request:
//   DB_TESTS=1 pnpm backend test free-spot-notice-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { FreeSpotNoticeRepository } from './repositories/free-spot-notice.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('FreeSpotNoticeRepository', () => {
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

  const repository = new FreeSpotNoticeRepository(prisma);
  // Long before anything else in the database could be due.
  const due = new Date('2001-01-01T12:00:00Z');
  const minutesBefore = (minutes: number): Date =>
    new Date(due.getTime() - minutes * 60 * 1000);

  it('takes one due notice at a time, the oldest first', async () => {
    const organizerId = await aUser();
    const [older, newer, waiting] = [
      await anEvent(organizerId),
      await anEvent(organizerId),
      await anEvent(organizerId),
    ];
    await repository.schedule({ eventId: newer, skippedUserIds: [] }, due);
    await repository.schedule(
      { eventId: older, skippedUserIds: ['gold', 'leaver'] },
      minutesBefore(5),
    );
    await repository.schedule(
      { eventId: waiting, skippedUserIds: [] },
      new Date(due.getTime() + 1),
    );

    await expect(repository.takeNextDue(due)).resolves.toEqual({
      eventId: older,
      skippedUserIds: ['gold', 'leaver'],
    });
    // What is not taken yet survives a restart in between.
    await expect(repository.getWaiting(newer)).resolves.not.toBeNull();
    await expect(repository.takeNextDue(due)).resolves.toMatchObject({
      eventId: newer,
    });
    await expect(repository.takeNextDue(due)).resolves.toBeNull();
    await expect(repository.getWaiting(waiting)).resolves.not.toBeNull();
  });

  it('gives one notice to one of two passes at once', async () => {
    const eventId = await anEvent(await aUser());
    await repository.schedule({ eventId, skippedUserIds: [] }, due);

    const taken = await Promise.all([
      repository.takeNextDue(due),
      repository.takeNextDue(due),
    ]);

    expect(taken.filter((notice) => notice !== null)).toHaveLength(1);
  });
});
