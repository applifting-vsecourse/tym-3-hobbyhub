import {
  CONVERSATIONS_PAGE_SIZE,
  ConversationSummary,
  DIRECT_MESSAGES_PAGE_SIZE,
  DIRECT_MESSAGES_PER_WINDOW,
  DirectMessage,
  DirectMessageEvent,
} from '@/modules/direct-message/domain/direct-message';
import { DirectMessageRepository } from '@/modules/direct-message/repositories/direct-message.repository';
import { FriendshipService } from '@/modules/friendship/services/friendship.service';
import { Identity } from '@/shared/auth/domain/identity';
import { HttpException, NotFoundException } from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { firstValueFrom, take, toArray } from 'rxjs';
import { DirectMessageEvents } from './direct-message-events';
import { DirectMessagesService } from './direct-messages.service';

const me = new Identity('me', 'jana@example.com', 'Jana', true);
const now = new Date('2030-01-15T12:00:00Z');

const aMessage = (id: string, senderId = 'me'): DirectMessage => ({
  id,
  body: `Zpráva ${id}`,
  createdAt: now,
  senderId,
  replyTo: null,
  reactions: [],
});

const aSummary = (friendId: string): ConversationSummary => ({
  friend: { id: friendId, name: friendId, image: null },
  lastMessage: { body: 'Ahoj', createdAt: now, isMine: false },
  unreadCount: 1,
});

describe('DirectMessagesService', () => {
  const setup = ({ friends = ['libor'] }: { friends?: string[] } = {}): {
    repository: ReturnType<typeof mock<DirectMessageRepository>>;
    friendships: ReturnType<typeof mock<FriendshipService>>;
    events: DirectMessageEvents;
    service: DirectMessagesService;
  } => {
    const repository = mock<DirectMessageRepository>();
    const friendships = mock<FriendshipService>();
    friendships.friendIdsOf.mockResolvedValue(friends);
    friendships.isFriend.mockImplementation((_, otherId) =>
      Promise.resolve(friends.includes(otherId)),
    );
    repository.findPartner.mockImplementation((id) =>
      Promise.resolve({ id, name: id, image: null }),
    );
    repository.findSentAtSince.mockResolvedValue([]);
    const events = new DirectMessageEvents();
    return {
      repository,
      friendships,
      events,
      service: new DirectMessagesService(repository, friendships, events),
    };
  };

  describe('listConversations', () => {
    it('lists only the conversations with friends', async () => {
      const { repository, service } = setup({ friends: ['libor', 'eva'] });
      repository.listConversations.mockResolvedValue([aSummary('libor')]);
      await service.listConversations(me, 0);
      expect(repository.listConversations).toHaveBeenCalledWith(
        'me',
        ['libor', 'eva'],
        0,
        CONVERSATIONS_PAGE_SIZE + 1,
      );
    });

    it('tells where the next page starts from the extra row', async () => {
      const { repository, service } = setup();
      repository.listConversations.mockResolvedValue(
        Array.from({ length: CONVERSATIONS_PAGE_SIZE + 1 }, (_, i) =>
          aSummary(`f${i}`),
        ),
      );
      const page = await service.listConversations(me, 20);
      expect(page.items).toHaveLength(CONVERSATIONS_PAGE_SIZE);
      expect(page.nextOffset).toBe(20 + CONVERSATIONS_PAGE_SIZE);
    });

    it('ends on a page without the extra row', async () => {
      const { repository, service } = setup();
      repository.listConversations.mockResolvedValue([aSummary('libor')]);
      await expect(service.listConversations(me, 0)).resolves.toEqual({
        items: [aSummary('libor')],
        nextOffset: null,
      });
    });
  });

  it('counts the unread messages of friends only', async () => {
    const { repository, service } = setup({ friends: ['libor'] });
    repository.countUnread.mockResolvedValue(3);
    await expect(service.countUnread(me)).resolves.toBe(3);
    expect(repository.countUnread).toHaveBeenCalledWith('me', ['libor']);
  });

  describe('listMessages', () => {
    it('gives the friend and the newest page', async () => {
      const { repository, service } = setup();
      repository.findMessages.mockResolvedValue([
        aMessage('m2'),
        aMessage('m1'),
      ]);
      await expect(
        service.listMessages(me, 'libor', undefined),
      ).resolves.toEqual({
        friend: { id: 'libor', name: 'libor', image: null },
        items: [aMessage('m2'), aMessage('m1')],
        nextBefore: null,
      });
      expect(repository.findMessages).toHaveBeenCalledWith(
        'me',
        'libor',
        undefined,
        DIRECT_MESSAGES_PAGE_SIZE + 1,
      );
    });

    it('points at the oldest message shown when older ones follow', async () => {
      const { repository, service } = setup();
      repository.findMessages.mockResolvedValue(
        Array.from({ length: DIRECT_MESSAGES_PAGE_SIZE + 1 }, (_, i) =>
          aMessage(`m${i}`),
        ),
      );
      const page = await service.listMessages(me, 'libor', 'm-newer');
      expect(page.items).toHaveLength(DIRECT_MESSAGES_PAGE_SIZE);
      expect(page.nextBefore).toBe(`m${DIRECT_MESSAGES_PAGE_SIZE - 1}`);
    });

    it.each([
      ['someone who is not a friend', 'cizi'],
      ['oneself', 'me'],
    ])(
      'answers %s as if the conversation did not exist',
      async (_, friendId) => {
        const { repository, service } = setup();
        await expect(
          service.listMessages(me, friendId, undefined),
        ).rejects.toThrow(NotFoundException);
        expect(repository.findMessages).not.toHaveBeenCalled();
      },
    );
  });

  describe('send', () => {
    it('records the message and tells both sides at once', async () => {
      const { repository, events, service } = setup();
      const message = aMessage('m1');
      repository.create.mockResolvedValue({
        ok: true,
        message,
        sentAtInWindow: [now],
      });
      const heardByLibor = firstValueFrom(events.for('libor'));
      const heardByMe = firstValueFrom(events.for('me'));

      await expect(
        service.send(me, 'libor', { body: 'Ahoj' }, now),
      ).resolves.toEqual(message);

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          senderId: 'me',
          recipientId: 'libor',
          body: 'Ahoj',
          limit: DIRECT_MESSAGES_PER_WINDOW,
        }),
      );
      await expect(heardByLibor).resolves.toEqual({
        type: 'message',
        friendId: 'me',
        message,
      });
      await expect(heardByMe).resolves.toEqual({
        type: 'message',
        friendId: 'libor',
        message,
      });
    });

    it('refuses someone who is not a friend, even with a pending request', async () => {
      const { repository, service } = setup();
      await expect(
        service.send(me, 'cizi', { body: 'Ahoj' }, now),
      ).rejects.toThrow(NotFoundException);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('refuses the message over the limit and says when the next may go', async () => {
      const { repository, service } = setup();
      const sent = Array.from(
        { length: DIRECT_MESSAGES_PER_WINDOW },
        (_, i) => new Date(now.getTime() - i * 1000),
      );
      repository.findSentAtSince.mockResolvedValue(sent);

      const error = await service
        .send(me, 'libor', { body: 'Ahoj' }, now)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect((error as HttpException).getResponse()).toMatchObject({
        code: 'MESSAGE_LIMIT_REACHED',
        details: {
          nextAllowedAt: new Date(
            now.getTime() - (DIRECT_MESSAGES_PER_WINDOW - 1) * 1000 + 60_000,
          ).toISOString(),
        },
      });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('refuses the message another window filled the limit with meanwhile', async () => {
      const { repository, service } = setup();
      repository.create.mockResolvedValue({
        ok: false,
        violation: 'MESSAGE_LIMIT_REACHED',
        sentAtInWindow: Array.from(
          { length: DIRECT_MESSAGES_PER_WINDOW },
          () => now,
        ),
      });
      const error = await service
        .send(me, 'libor', { body: 'Ahoj' }, now)
        .catch((e: unknown) => e);
      expect((error as HttpException).getStatus()).toBe(429);
    });
  });

  describe('a reply', () => {
    it('hands on which message it answers', async () => {
      const { repository, service } = setup();
      repository.create.mockResolvedValue({
        ok: true,
        message: aMessage('m2'),
        sentAtInWindow: [now],
      });
      await service.send(me, 'libor', { body: 'Jdu', replyToId: 'm1' }, now);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ body: 'Jdu', replyToId: 'm1' }),
      );
    });

    it.each([
      ['ALREADY_REPLIED', 409],
      ['REPLY_TARGET_NOT_FOUND', 404],
    ] as const)('is refused with %s', async (violation, status) => {
      const { repository, service } = setup();
      repository.create.mockResolvedValue({ ok: false, violation });
      const error = await service
        .send(me, 'libor', { body: 'Jdu', replyToId: 'm1' }, now)
        .catch((e: unknown) => e);
      expect((error as HttpException).getStatus()).toBe(status);
      expect((error as HttpException).getResponse()).toMatchObject({
        code: violation,
      });
    });
  });

  describe('react', () => {
    it('sets the reaction and tells both sides', async () => {
      const { repository, events, service } = setup();
      const message = {
        ...aMessage('m1', 'libor'),
        reactions: [{ userId: 'me', reaction: 'HEART' }],
      };
      repository.setReaction.mockResolvedValue(message);
      const heardByLibor = firstValueFrom(events.for('libor'));
      const heardByMe = firstValueFrom(events.for('me'));

      await expect(
        service.react(me, 'libor', 'm1', 'HEART', now),
      ).resolves.toEqual(message);

      expect(repository.setReaction).toHaveBeenCalledWith({
        userId: 'me',
        friendId: 'libor',
        messageId: 'm1',
        reaction: 'HEART',
        now,
      });
      await expect(heardByLibor).resolves.toEqual({
        type: 'message-changed',
        friendId: 'me',
        message,
      });
      await expect(heardByMe).resolves.toEqual({
        type: 'message-changed',
        friendId: 'libor',
        message,
      });
    });

    it('answers 404 for a message that is not in the conversation', async () => {
      const { repository, service } = setup();
      repository.setReaction.mockResolvedValue(null);
      await expect(service.react(me, 'libor', 'x', 'HEART')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuses someone who is not a friend', async () => {
      const { repository, service } = setup();
      await expect(service.react(me, 'cizi', 'm1', null)).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.setReaction).not.toHaveBeenCalled();
    });
  });

  describe('markRead', () => {
    it("tells the reader's other windows when something was read", async () => {
      const { repository, events, service } = setup();
      repository.markRead.mockResolvedValue(true);
      const heard = firstValueFrom(events.for('me'));
      await service.markRead(me, 'libor');
      await expect(heard).resolves.toEqual({ type: 'read', friendId: 'libor' });
      expect(repository.markRead).toHaveBeenCalledWith('me', 'libor');
    });

    it('stays quiet when nothing was unread', async () => {
      const { repository, events, service } = setup();
      repository.markRead.mockResolvedValue(false);
      const heard: DirectMessageEvent[] = [];
      const subscription = events.for('me').subscribe((e) => heard.push(e));
      await service.markRead(me, 'libor');
      subscription.unsubscribe();
      expect(heard).toEqual([]);
    });

    it('refuses someone who is not a friend', async () => {
      const { repository, service } = setup();
      await expect(service.markRead(me, 'cizi')).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.markRead).not.toHaveBeenCalled();
    });
  });

  it('tells each user only what concerns them', async () => {
    const events = new DirectMessageEvents();
    const heard = firstValueFrom(events.for('me').pipe(take(1), toArray()));
    events.publish('someone', { type: 'read', friendId: 'x' });
    events.publish('me', { type: 'read', friendId: 'libor' });
    await expect(heard).resolves.toEqual([{ type: 'read', friendId: 'libor' }]);
  });
});
