// ADR-0049: private messages against a real PostgreSQL: the CHECK
// constraints the migration adds, the queries of the overview and the unread
// count, paging, reading, the limit under concurrent requests and deleting an
// account. On request:
//   DB_TESTS=1 pnpm backend test direct-message-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { friendPairOf } from '@/modules/friendship/domain/friendship';
import { DIRECT_MESSAGES_PER_WINDOW } from './domain/direct-message';
import { DirectMessageRepository } from './repositories/direct-message.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

const MINUTE = 60 * 1000;

describeDb('direct messages in the database', () => {
  const prisma = new PrismaService();
  const repository = new DirectMessageRepository(prisma);
  const now = new Date('2030-01-15T12:00:00Z');
  const userIds: string[] = [];
  let jana: string;
  let libor: string;

  const random = (): string => Math.random().toString(36).slice(2);
  const at = (seconds: number): Date =>
    new Date(now.getTime() + seconds * 1000);

  // Upper and lower case ids, so the order of the pair is the byte order.
  const aUser = async (prefix: string): Promise<string> => {
    const user = await prisma.user.create({
      data: {
        id: `${prefix}-${random()}`,
        name: prefix,
        email: `test-${random()}@example.com`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      },
    });
    userIds.push(user.id);
    return user.id;
  };

  const send = (
    senderId: string,
    recipientId: string,
    when: Date,
    body = 'Ahoj',
    replyToId?: string,
  ): ReturnType<DirectMessageRepository['create']> =>
    repository.create({
      senderId,
      recipientId,
      body,
      replyToId,
      windowStart: new Date(when.getTime() - MINUTE),
      limit: DIRECT_MESSAGES_PER_WINDOW,
      now: when,
    });

  beforeEach(async () => {
    jana = await aUser('jana');
    libor = await aUser('Libor');
  });

  afterEach(async () => {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    userIds.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('the CHECK constraints', () => {
    const conversation = async (): Promise<string> =>
      (
        await prisma.conversation.create({
          data: { ...friendPairOf(jana, libor), lastMessageAt: now },
        })
      ).id;

    it('keeps the pair in the order friendPairOf gives', async () => {
      const pair = friendPairOf(jana, libor);
      await expect(
        prisma.conversation.create({
          data: {
            userAId: pair.userBId,
            userBId: pair.userAId,
            lastMessageAt: now,
          },
        }),
      ).rejects.toThrow(/conversation_ordered_pair/);
    });

    it('refuses a conversation with oneself', async () => {
      await expect(
        prisma.conversation.create({
          data: { userAId: jana, userBId: jana, lastMessageAt: now },
        }),
      ).rejects.toThrow(/conversation_ordered_pair/);
    });

    it('keeps one conversation per pair', async () => {
      await conversation();
      await expect(conversation()).rejects.toThrow();
    });

    it('keeps a message of 1000 characters, an emoji counting as one', async () => {
      const conversationId = await conversation();
      await expect(
        prisma.directMessage.create({
          data: { conversationId, senderId: jana, body: '🏐'.repeat(1000) },
        }),
      ).resolves.toBeDefined();
      await expect(
        prisma.directMessage.create({
          data: { conversationId, senderId: jana, body: 'x'.repeat(1001) },
        }),
      ).rejects.toThrow();
    });

    it.each(['', ' ', '\n\t 　'])(
      'refuses a message of whitespace only (%j)',
      async (body) => {
        const conversationId = await conversation();
        await expect(
          prisma.directMessage.create({
            data: { conversationId, senderId: jana, body },
          }),
        ).rejects.toThrow(/direct_message_body_not_blank/);
      },
    );
  });

  it('starts the conversation with the first message, from either side', async () => {
    await send(libor, jana, at(0));
    await send(jana, libor, at(1));
    expect(
      await prisma.conversation.findMany({
        where: friendPairOf(jana, libor),
      }),
    ).toHaveLength(1);
  });

  describe('the overview', () => {
    it('lists the friends given, the latest message first, with what is unread', async () => {
      const eva = await aUser('eva');
      await send(libor, jana, at(0), 'První');
      await send(libor, jana, at(1), 'Druhá');
      await send(jana, eva, at(2), 'Evě');

      const rows = await repository.listConversations(
        jana,
        [libor, eva],
        0,
        10,
      );

      expect(rows).toEqual([
        {
          friend: { id: eva, name: 'eva', image: null },
          lastMessage: { body: 'Evě', createdAt: at(2), isMine: true },
          unreadCount: 0,
        },
        {
          friend: { id: libor, name: 'Libor', image: null },
          lastMessage: { body: 'Druhá', createdAt: at(1), isMine: false },
          unreadCount: 2,
        },
      ]);
    });

    it('leaves out a conversation with someone not among the friends', async () => {
      await send(libor, jana, at(0));
      await expect(
        repository.listConversations(jana, [], 0, 10),
      ).resolves.toEqual([]);
      const eva = await aUser('eva');
      await expect(
        repository.listConversations(jana, [eva], 0, 10),
      ).resolves.toEqual([]);
      await expect(repository.countUnread(jana, [eva])).resolves.toBe(0);
    });
  });

  describe('reading', () => {
    it("counts the friend's messages after the last read, never one's own", async () => {
      await send(libor, jana, at(0));
      await send(jana, libor, at(1));
      await send(libor, jana, at(2));
      await expect(repository.countUnread(jana, [libor])).resolves.toBe(2);
      await expect(repository.countUnread(libor, [jana])).resolves.toBe(1);
    });

    it("marks the friend's messages read up to the newest", async () => {
      await send(libor, jana, at(0));
      await send(libor, jana, at(1));
      await expect(repository.markRead(jana, libor)).resolves.toBe(true);
      await expect(repository.countUnread(jana, [libor])).resolves.toBe(0);
      // Libor's side is untouched.
      await send(jana, libor, at(2));
      await expect(repository.countUnread(libor, [jana])).resolves.toBe(1);
    });

    it('changes nothing when nothing is unread or there is no conversation', async () => {
      await expect(repository.markRead(jana, libor)).resolves.toBe(false);
      await send(libor, jana, at(0));
      await repository.markRead(jana, libor);
      await expect(repository.markRead(jana, libor)).resolves.toBe(false);
    });

    it('counts a message that came after the reading', async () => {
      await send(libor, jana, at(0));
      await repository.markRead(jana, libor);
      await send(libor, jana, at(1));
      await expect(repository.countUnread(jana, [libor])).resolves.toBe(1);
    });
  });

  describe('paging', () => {
    it('gives the newest first and the older ones before a message', async () => {
      for (let i = 0; i < 5; i++) await send(jana, libor, at(i * 61), `m${i}`);
      const first = await repository.findMessages(libor, jana, undefined, 2);
      expect(first.map((m) => m.body)).toEqual(['m4', 'm3']);
      const older = await repository.findMessages(libor, jana, first[1].id, 10);
      expect(older.map((m) => m.body)).toEqual(['m2', 'm1', 'm0']);
    });

    it('keeps the order of messages written at the same moment', async () => {
      await send(jana, libor, at(0), 'a');
      await send(libor, jana, at(0), 'b');
      await send(jana, libor, at(0), 'c');
      const all = await repository.findMessages(jana, libor, undefined, 10);
      const [newest, ...rest] = all;
      const older = await repository.findMessages(jana, libor, newest.id, 10);
      expect(older.map((m) => m.id)).toEqual(rest.map((m) => m.id));
    });

    it('gives nothing for a cursor from another conversation', async () => {
      const eva = await aUser('eva');
      const toEva = await send(jana, eva, at(0));
      await send(jana, libor, at(1));
      if (!toEva.ok) throw new Error('not sent');
      await expect(
        repository.findMessages(jana, libor, toEva.message.id, 10),
      ).resolves.toEqual([]);
    });
  });

  describe('the limit', () => {
    it('lets through no more than the limit at once', async () => {
      const results = await Promise.all(
        Array.from({ length: DIRECT_MESSAGES_PER_WINDOW + 5 }, () =>
          send(jana, libor, now),
        ),
      );
      expect(results.filter((result) => result.ok)).toHaveLength(
        DIRECT_MESSAGES_PER_WINDOW,
      );
    });

    it('counts the messages to every friend together and frees up after a minute', async () => {
      const eva = await aUser('eva');
      for (let i = 0; i < DIRECT_MESSAGES_PER_WINDOW; i++) {
        await send(jana, i % 2 ? libor : eva, now);
      }
      await expect(send(jana, libor, at(1))).resolves.toMatchObject({
        ok: false,
      });
      await expect(send(jana, libor, at(61))).resolves.toMatchObject({
        ok: true,
      });
    });
  });

  // The id of a message that must have gone out.
  const sent = async (...args: Parameters<typeof send>): Promise<string> => {
    const result = await send(...args);
    if (!result.ok) throw new Error(result.violation);
    return result.message.id;
  };

  describe('replies', () => {
    it("quotes the message answered, the friend's or one's own", async () => {
      const question = await sent(libor, jana, at(0), 'Jdeš?');
      await sent(jana, libor, at(1), 'Jdu', question);
      await sent(libor, jana, at(2), 'V šest', question);
      const messages = await repository.findMessages(jana, libor, undefined, 9);
      expect(messages.map((m) => m.replyTo)).toEqual([
        { id: question, senderId: libor, body: 'Jdeš?' },
        { id: question, senderId: libor, body: 'Jdeš?' },
        null,
      ]);
    });

    it('lets one person answer a message once, even at the same moment', async () => {
      const question = await sent(libor, jana, at(0));
      const results = await Promise.all(
        [1, 2, 3].map(() => send(jana, libor, at(1), 'Jdu', question)),
      );
      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(results.filter((result) => !result.ok)).toEqual([
        { ok: false, violation: 'ALREADY_REPLIED' },
        { ok: false, violation: 'ALREADY_REPLIED' },
      ]);
    });

    it('refuses to answer a message of another conversation, in the database too', async () => {
      const eva = await aUser('eva');
      const toEva = await sent(jana, eva, at(0));
      await sent(jana, libor, at(0));
      await expect(send(jana, libor, at(1), 'Ahoj', toEva)).resolves.toEqual({
        ok: false,
        violation: 'REPLY_TARGET_NOT_FOUND',
      });
      const { id } = await prisma.conversation.findUniqueOrThrow({
        where: { userAId_userBId: friendPairOf(jana, libor) },
      });
      await expect(
        prisma.directMessage.create({
          data: {
            conversationId: id,
            senderId: jana,
            body: 'Ahoj',
            replyToId: toEva,
          },
        }),
      ).rejects.toThrow();
    });
  });

  describe('reactions', () => {
    const react = (
      userId: string,
      friendId: string,
      messageId: string,
      reaction: 'HEART' | 'LAUGH' | null,
    ): ReturnType<DirectMessageRepository['setReaction']> =>
      repository.setReaction({
        userId,
        friendId,
        messageId,
        reaction,
        now: at(5),
      });

    it('keeps one reaction per person, the last one, and takes it away', async () => {
      const message = await sent(jana, libor, at(0));
      await react(libor, jana, message, 'HEART');
      await react(jana, libor, message, 'HEART');
      const changed = await react(libor, jana, message, 'LAUGH');
      expect(changed?.reactions).toHaveLength(2);
      expect(changed?.reactions).toEqual(
        expect.arrayContaining([
          { userId: libor, reaction: 'LAUGH' },
          { userId: jana, reaction: 'HEART' },
        ]),
      );
      const without = await react(libor, jana, message, null);
      expect(without?.reactions).toEqual([{ userId: jana, reaction: 'HEART' }]);
    });

    it('touches no message of another conversation', async () => {
      const eva = await aUser('eva');
      const toEva = await sent(jana, eva, at(0));
      await sent(jana, libor, at(0));
      await expect(react(libor, jana, toEva, 'HEART')).resolves.toBeNull();
      await expect(
        prisma.directMessageReaction.count({ where: { messageId: toEva } }),
      ).resolves.toBe(0);
    });

    it('is nothing to read', async () => {
      const message = await sent(jana, libor, at(0));
      await react(libor, jana, message, 'HEART');
      await expect(repository.countUnread(jana, [libor])).resolves.toBe(0);
    });
  });

  it("deletes the conversation with an account, the other side's messages too", async () => {
    const first = await sent(libor, jana, at(0));
    // Answers and reactions across the two sides do not stand in the way.
    const answer = await sent(jana, libor, at(1), 'Ahoj', first);
    await sent(libor, jana, at(2), 'Ahoj', answer);
    await prisma.directMessageReaction.createMany({
      data: [
        { messageId: first, userId: jana, reaction: 'HEART' },
        { messageId: answer, userId: libor, reaction: 'HEART' },
      ],
    });
    await prisma.user.delete({ where: { id: libor } });
    await expect(
      prisma.conversation.count({
        where: { OR: [{ userAId: jana }, { userBId: jana }] },
      }),
    ).resolves.toBe(0);
    await expect(
      prisma.directMessage.count({ where: { senderId: jana } }),
    ).resolves.toBe(0);
  });
});
