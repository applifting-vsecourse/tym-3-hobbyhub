// ADR-0040: the messages of an event against a real PostgreSQL: the
// CHECK constraints the migration adds, whom a message may reach and the limit
// under concurrent requests. On request:
//   DB_TESTS=1 pnpm backend test event-message-db
import { NoticeboardRepository } from '@/modules/event-message/repositories/noticeboard.repository';
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { EVENT_MESSAGES_PER_WINDOW } from './domain/event-message';
import { EventMessageRepository } from './repositories/event-message.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

describeDb('event messages in the database', () => {
  const prisma = new PrismaService();
  const repository = new EventMessageRepository(prisma);
  const now = new Date('2030-01-15T12:00:00Z');
  const windowStart = new Date(now.getTime() - DAY);
  const userIds: string[] = [];
  let categoryId: string;
  let activityId: string;
  let organizerId: string;
  let eventId: string;

  const random = (): string => Math.random().toString(36).slice(2);

  const aUser = async (name = 'Test'): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `test-${random()}`,
        name,
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    userIds.push(user.id);
    return user.id;
  };

  beforeEach(async () => {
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
        defaultMaxParticipants: 8,
      },
    });
    activityId = activity.id;
    organizerId = await aUser('Organizer');
    const startAt = new Date(now.getTime() + 2 * DAY);
    const event = await prisma.event.create({
      data: {
        title: 'Test',
        description: 'Test',
        status: 'PUBLISHED',
        venueType: 'PLACE',
        startAt,
        endAt: new Date(startAt.getTime() + HOUR),
        minParticipants: 2,
        maxParticipants: 8,
        locationStreet: 'Ulice 1',
        locationCity: 'Praha',
        locationPostalCode: '11000',
        locationCountry: 'Česko',
        activityId,
        organizerId,
      },
    });
    eventId = event.id;
  });

  afterEach(async () => {
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.activity.deleteMany({ where: { categoryId } });
    await prisma.activityCategory.delete({ where: { id: categoryId } });
    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const insert = (
    data: { body?: string; recipientCount?: number; createdAt?: Date } = {},
  ): Promise<unknown> =>
    prisma.eventMessage.create({
      data: {
        eventId,
        senderId: organizerId,
        body: 'Vezměte si sálovky.',
        recipientCount: 1,
        createdAt: now,
        ...data,
      },
    });

  const send = (at: Date = now): ReturnType<EventMessageRepository['create']> =>
    repository.create({
      eventId,
      senderId: organizerId,
      body: 'Sraz u zadního vchodu.',
      recipientCount: 2,
      pickedIds: null,
      pollOptions: [],
      windowStart: new Date(at.getTime() - DAY),
      limit: EVENT_MESSAGES_PER_WINDOW,
      now: at,
    });

  // ADR-0052.
  describe('the noticeboard', () => {
    it('shows a picked message only to the picked and the organizers', async () => {
      const board = new NoticeboardRepository(prisma);
      await repository.create({
        eventId,
        senderId: organizerId,
        body: 'Jen pro tebe.',
        recipientCount: 1,
        pickedIds: [organizerId],
        pollOptions: ['Ano', 'Ne'],
        windowStart: new Date(now.getTime() - DAY),
        limit: EVENT_MESSAGES_PER_WINDOW,
        now,
      });
      const page = { offset: 0, limit: 10 };
      const read = (userId: string, isOrganizer: boolean) =>
        board.findPage(eventId, { userId, isOrganizer, mutedIds: [] }, page);

      await expect(read('someone-else', false)).resolves.toMatchObject({
        total: 0,
      });
      const { items } = await read(organizerId, false);
      const [message] = items;
      expect(message!.pollOptions.map((o) => o.label)).toEqual(['Ano', 'Ne']);

      const [yes, no] = message!.pollOptions;
      await board.vote(message!.id, organizerId, yes!.id);
      await board.vote(message!.id, organizerId, no!.id);
      // Somebody without a seat (any more): their vote is not counted.
      await board.vote(message!.id, await aUser(), yes!.id);
      await board.setReaction(message!.id, organizerId, '👍', true);
      await board.setReaction(message!.id, organizerId, '👍', true);
      await expect(
        board.setReaction(message!.id, organizerId, '💩', true),
      ).rejects.toThrow();
      await expect(read(organizerId, true)).resolves.toMatchObject({
        items: [
          {
            pollVotes: [{ optionId: no!.id }],
            reactions: [{ emoji: '👍' }],
          },
        ],
      });

      await board.softDelete(message!.id, now);
      await expect(read(organizerId, true)).resolves.toMatchObject({
        total: 0,
      });
      // It still counts towards the limit of the day.
      await expect(
        repository.findSentAtSince(eventId, new Date(now.getTime() - DAY)),
      ).resolves.toHaveLength(1);
    });
  });

  describe('the CHECK constraints', () => {
    it('keeps a message of 1000 characters, an emoji counting as one', async () => {
      await expect(insert({ body: '🏐'.repeat(1000) })).resolves.toBeDefined();
    });

    it('refuses a longer one', async () => {
      await expect(insert({ body: 'x'.repeat(1001) })).rejects.toThrow();
    });

    it.each(['', ' ', '\n\t 　'])(
      'refuses a message of whitespace only (%j)',
      async (body) => {
        await expect(insert({ body })).rejects.toThrow(
          /event_message_body_not_blank/,
        );
      },
    );

    it('refuses a message nobody got', async () => {
      await expect(insert({ recipientCount: 0 })).rejects.toThrow(
        /event_message_recipient_count_positive/,
      );
    });

    it('keeps the message, without its sender, once the sender is deleted', async () => {
      // A co-organizer: the main organizer's account cannot go with the event.
      const coOrganizerId = await aUser('Co-organizer');
      await prisma.eventMessage.create({
        data: {
          eventId,
          senderId: coOrganizerId,
          body: 'Ahoj.',
          recipientCount: 1,
        },
      });
      await prisma.user.delete({ where: { id: coOrganizerId } });

      await expect(
        prisma.eventMessage.findMany({
          where: { eventId },
          select: { senderId: true },
        }),
      ).resolves.toEqual([{ senderId: null }]);
    });
  });

  describe('whom a message may reach', () => {
    it('is the approved participants by name, without the excluded', async () => {
      const zuzana = await aUser('Zuzana');
      const adam = await aUser('Adam');
      const blocked = await aUser('Blocked');
      const waiting = await aUser('Waiting');
      const cancelled = await aUser('Cancelled');
      await prisma.participation.createMany({
        data: [
          { eventId, userId: zuzana, status: 'APPROVED' },
          { eventId, userId: adam, status: 'APPROVED' },
          { eventId, userId: blocked, status: 'APPROVED' },
          {
            eventId,
            userId: waiting,
            status: 'WAITLISTED',
            waitlistPosition: 1,
          },
          { eventId, userId: cancelled, status: 'CANCELLED' },
        ],
      });

      await expect(
        repository.findApprovedParticipants(eventId, [blocked]),
      ).resolves.toEqual([
        { id: adam, name: 'Adam', image: null },
        { id: zuzana, name: 'Zuzana', image: null },
      ]);
    });
  });

  describe('the limit', () => {
    it('counts only the messages of the last 24 hours', async () => {
      await insert({ createdAt: new Date(now.getTime() - DAY) });
      await insert({ createdAt: new Date(now.getTime() - DAY + 1) });

      await expect(
        repository.findSentAtSince(eventId, windowStart),
      ).resolves.toEqual([new Date(now.getTime() - DAY + 1)]);
    });

    it('records a message under the limit and refuses the one over it', async () => {
      for (let hours = 1; hours < EVENT_MESSAGES_PER_WINDOW; hours += 1) {
        await insert({ createdAt: new Date(now.getTime() - hours * HOUR) });
      }

      const last = await send();
      expect(last).toEqual(
        expect.objectContaining({
          ok: true,
          message: expect.objectContaining({ createdAt: now }),
        }),
      );
      expect(last.sentAtInWindow).toHaveLength(EVENT_MESSAGES_PER_WINDOW);

      const over = await send(new Date(now.getTime() + 1000));
      expect(over).toEqual(
        expect.objectContaining({
          ok: false,
          sentAtInWindow: expect.any(Array),
        }),
      );
      await expect(
        prisma.eventMessage.count({ where: { eventId } }),
      ).resolves.toBe(EVENT_MESSAGES_PER_WINDOW);
    });

    it('lets no more than the limit through when they come at once', async () => {
      const results = await Promise.all(
        Array.from({ length: EVENT_MESSAGES_PER_WINDOW + 3 }, () => send()),
      );

      expect(results.filter((result) => result.ok)).toHaveLength(
        EVENT_MESSAGES_PER_WINDOW,
      );
      await expect(
        prisma.eventMessage.count({ where: { eventId } }),
      ).resolves.toBe(EVENT_MESSAGES_PER_WINDOW);
    });

    it('goes with its event', async () => {
      await insert();
      await prisma.event.delete({ where: { id: eventId } });

      await expect(
        prisma.eventMessage.count({ where: { eventId } }),
      ).resolves.toBe(0);
    });
  });
});
