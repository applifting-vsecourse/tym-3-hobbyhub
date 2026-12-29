import {
  FRIEND_SEARCH_MAX_RESULTS,
  FRIEND_SEARCH_PAGE_SIZE,
  FriendRequest,
  FRIENDS_PAGE_SIZE,
  RECEIVED_FRIEND_REQUESTS_PAGE_SIZE,
} from '@/modules/friendship/domain/friendship';
import {
  FoundUserRow,
  FriendshipRepository,
  PendingRequestExistsError,
  StoredFriend,
  StoredFriendRequest,
  StoredRelation,
} from '@/modules/friendship/repositories/friendship.repository';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { FriendshipService } from './friendship.service';

const me = new Identity('u1', 'jana@example.com', 'Jana', true);

const pending = (senderId: string, recipientId: string): FriendRequest => ({
  id: 'r1',
  senderId,
  recipientId,
  status: 'PENDING',
  requestedAt: new Date('2026-11-14T10:00:00Z'),
  decidedAt: null,
});

const aFound = (id: string): FoundUserRow => ({
  id,
  name: `Person ${id}`,
  image: null,
});

const noRelations = (ids: readonly string[]): Map<string, StoredRelation> =>
  new Map(ids.map((id) => [id, { isFriend: false, pendingRequest: null }]));

describe('FriendshipService', () => {
  const setup = (): {
    repository: ReturnType<typeof mock<FriendshipRepository>>;
    notifications: ReturnType<typeof mock<NotificationsService>>;
    blocks: ReturnType<typeof mock<UserBlockVisibility>>;
    premium: ReturnType<typeof mock<PremiumStatus>>;
    service: FriendshipService;
  } => {
    const repository = mock<FriendshipRepository>();
    const notifications = mock<NotificationsService>();
    const blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue([]);
    blocks.hiddenFrom.mockResolvedValue([]);
    const premium = mock<PremiumStatus>();
    premium.premiumAmong.mockResolvedValue(new Set());
    return {
      repository,
      notifications,
      blocks,
      premium,
      service: new FriendshipService(
        repository,
        notifications,
        blocks,
        premium,
      ),
    };
  };

  describe('relationBetween', () => {
    it.each([
      ['none', false, null],
      ['request_sent', false, pending('u1', 'u2')],
      ['request_received', false, pending('u2', 'u1')],
      ['friends', true, null],
    ] as const)('answers %s', async (relation, isFriend, request) => {
      const { repository, service } = setup();
      repository.areFriends.mockResolvedValue(isFriend);
      repository.findPendingRequestBetween.mockResolvedValue(request);
      await expect(service.relationBetween('u1', 'u2')).resolves.toBe(relation);
    });

    it('has no relation with oneself, without asking', async () => {
      const { repository, service } = setup();
      await expect(service.relationBetween('u1', 'u1')).resolves.toBe('none');
      expect(repository.areFriends).not.toHaveBeenCalled();
    });
  });

  describe('relationsWith', () => {
    it("answers each person's relation, and none for oneself", async () => {
      const { repository, service } = setup();
      repository.findRelationsWith.mockResolvedValue(
        new Map<string, StoredRelation>([
          ['u2', { isFriend: true, pendingRequest: null }],
          ['u3', { isFriend: false, pendingRequest: { senderId: 'u3' } }],
        ]),
      );
      const relations = await service.relationsWith('u1', ['u1', 'u2', 'u3']);
      expect(Object.fromEntries(relations)).toEqual({
        u1: 'none',
        u2: 'friends',
        u3: 'request_received',
      });
      expect(repository.findRelationsWith).toHaveBeenCalledWith('u1', [
        'u2',
        'u3',
      ]);
    });
  });

  describe('search', () => {
    it('asks for one row more than a page, for the viewer and the text', async () => {
      const { repository, service } = setup();
      repository.searchUsers.mockResolvedValue([]);
      repository.findRelationsWith.mockResolvedValue(new Map());
      await service.search(me, 'nov', 40);
      expect(repository.searchUsers).toHaveBeenCalledWith(
        'u1',
        'nov',
        40,
        FRIEND_SEARCH_PAGE_SIZE + 1,
        [],
      );
    });

    // People blocked from the viewer are not found.
    // Either way, as sending a request: whom I blocked is not found
    // either, or the request to them would end in 404.
    it('leaves out the people blocked with the viewer, either way', async () => {
      const { repository, blocks, service } = setup();
      blocks.hiddenFor.mockResolvedValue(['u9']);
      blocks.hiddenFrom.mockResolvedValue(['u8', 'u9']);
      repository.searchUsers.mockResolvedValue([]);
      repository.findRelationsWith.mockResolvedValue(new Map());
      await service.search(me, 'nov', 0);
      expect(blocks.hiddenFor).toHaveBeenCalledWith('u1');
      expect(blocks.hiddenFrom).toHaveBeenCalledWith('u1');
      expect(repository.searchUsers).toHaveBeenCalledWith(
        'u1',
        'nov',
        0,
        FRIEND_SEARCH_PAGE_SIZE + 1,
        ['u9', 'u8'],
      );
    });

    it("gives each person found the viewer's relation and premium badge", async () => {
      const { repository, premium, service } = setup();
      // ADR-0041: asked for the whole page at once.
      premium.premiumAmong.mockResolvedValue(new Set(['u3']));
      repository.searchUsers.mockResolvedValue([
        { id: 'u2', name: 'Libor', image: 'data:x' },
        aFound('u3'),
      ]);
      repository.findRelationsWith.mockResolvedValue(
        new Map<string, StoredRelation>([
          ['u2', { isFriend: false, pendingRequest: { senderId: 'u2' } }],
          ['u3', { isFriend: true, pendingRequest: null }],
        ]),
      );
      await expect(service.search(me, 'li', 0)).resolves.toEqual({
        items: [
          {
            id: 'u2',
            name: 'Libor',
            image: 'data:x',
            relation: 'request_received',
            isPremium: false,
          },
          {
            id: 'u3',
            name: 'Person u3',
            image: null,
            relation: 'friends',
            isPremium: true,
          },
        ],
        nextOffset: null,
        isCapped: false,
      });
      expect(repository.findRelationsWith).toHaveBeenCalledWith('u1', [
        'u2',
        'u3',
      ]);
      expect(premium.premiumAmong).toHaveBeenCalledWith(['u2', 'u3']);
    });

    it('cuts the extra row and says where the next page starts', async () => {
      const { repository, service } = setup();
      repository.searchUsers.mockResolvedValue(
        Array.from({ length: FRIEND_SEARCH_PAGE_SIZE + 1 }, (_, i) =>
          aFound(`p${i}`),
        ),
      );
      repository.findRelationsWith.mockImplementation((_viewerId, ids) =>
        Promise.resolve(noRelations(ids)),
      );
      const page = await service.search(me, 'pe', 20);
      expect(page.items).toHaveLength(FRIEND_SEARCH_PAGE_SIZE);
      expect(page.items.map((item) => item.id)).not.toContain(
        `p${FRIEND_SEARCH_PAGE_SIZE}`,
      );
      expect(page.nextOffset).toBe(20 + FRIEND_SEARCH_PAGE_SIZE);
      expect(page.isCapped).toBe(false);
    });

    // A short text must not page through every user.
    it('stops at the last page allowed and says more people match', async () => {
      const { repository, service } = setup();
      repository.searchUsers.mockResolvedValue(
        Array.from({ length: FRIEND_SEARCH_PAGE_SIZE + 1 }, (_, i) =>
          aFound(`p${i}`),
        ),
      );
      repository.findRelationsWith.mockImplementation((_viewerId, ids) =>
        Promise.resolve(noRelations(ids)),
      );
      const page = await service.search(
        me,
        'pe',
        FRIEND_SEARCH_MAX_RESULTS - FRIEND_SEARCH_PAGE_SIZE,
      );
      expect(page.items).toHaveLength(FRIEND_SEARCH_PAGE_SIZE);
      expect(page.nextOffset).toBeNull();
      expect(page.isCapped).toBe(true);
    });

    it('is not capped when the last page allowed is also the last match', async () => {
      const { repository, service } = setup();
      repository.searchUsers.mockResolvedValue([aFound('p1')]);
      repository.findRelationsWith.mockImplementation((_viewerId, ids) =>
        Promise.resolve(noRelations(ids)),
      );
      const page = await service.search(
        me,
        'pe',
        FRIEND_SEARCH_MAX_RESULTS - FRIEND_SEARCH_PAGE_SIZE,
      );
      expect(page).toMatchObject({ nextOffset: null, isCapped: false });
    });
  });

  describe('sendRequest', () => {
    const reachableStranger = (): ReturnType<typeof setup> => {
      const context = setup();
      context.repository.isActive.mockResolvedValue(true);
      context.repository.isReachable.mockResolvedValue(true);
      context.repository.areFriends.mockResolvedValue(false);
      context.repository.findPendingRequestBetween.mockResolvedValue(null);
      context.repository.countRequestsSince.mockResolvedValue(0);
      context.repository.createRequest.mockResolvedValue('r1');
      return context;
    };

    afterEach(() => jest.useRealTimers());

    it('creates the request from the signed-in user', async () => {
      const { repository, service } = reachableStranger();
      await expect(service.sendRequest(me, 'u2')).resolves.toEqual({
        relation: 'request_sent',
        notifyRecipient: true,
      });
      expect(repository.createRequest).toHaveBeenCalledWith('u1', 'u2');
    });

    it('tells the recipient about the request', async () => {
      const { notifications, service } = reachableStranger();
      await service.sendRequest(me, 'u2');
      expect(notifications.notifyFriendRequest).toHaveBeenCalledWith({
        request: { id: 'r1' },
        sender: me,
        recipientId: 'u2',
      });
    });

    it('tells nobody about a request over the limit', async () => {
      const { repository, notifications, service } = reachableStranger();
      repository.countRequestsSince.mockResolvedValue(3);
      await service.sendRequest(me, 'u2');
      expect(repository.createRequest).toHaveBeenCalled();
      expect(notifications.notifyFriendRequest).not.toHaveBeenCalled();
    });

    it('tells nobody when the request was refused', async () => {
      const { repository, notifications, service } = reachableStranger();
      repository.areFriends.mockResolvedValue(true);
      await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(notifications.notifyFriendRequest).not.toHaveBeenCalled();
    });

    // The recipient hears of at most 3 requests from the same sender an hour.
    it.each([
      [0, true],
      [2, true],
      [3, false],
      [7, false],
    ])(
      'with %i earlier requests within the hour, notifies the recipient: %p',
      async (earlier, notifyRecipient) => {
        jest.useFakeTimers().setSystemTime(new Date('2026-11-15T12:00:00Z'));
        const { repository, service } = reachableStranger();
        repository.countRequestsSince.mockResolvedValue(earlier);
        await expect(service.sendRequest(me, 'u2')).resolves.toMatchObject({
          notifyRecipient,
        });
        expect(repository.countRequestsSince).toHaveBeenCalledWith(
          'u1',
          'u2',
          new Date('2026-11-15T11:00:00Z'),
        );
        expect(repository.createRequest).toHaveBeenCalled();
      },
    );

    it('refuses a request to oneself', async () => {
      const { repository, service } = reachableStranger();
      await expect(service.sendRequest(me, 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.createRequest).not.toHaveBeenCalled();
    });

    it('answers not found for a missing, blocked or deleted account', async () => {
      const { repository, service } = reachableStranger();
      repository.isReachable.mockResolvedValue(false);
      await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.createRequest).not.toHaveBeenCalled();
    });

    // Neither of a blocked pair may learn of the block.
    it.each([
      ['hidden from the sender', 'hiddenFor'],
      ['hiding from the sender', 'hiddenFrom'],
    ] as const)(
      'answers not found for someone %s by a block',
      async (_case, side) => {
        const { repository, blocks, service } = reachableStranger();
        blocks[side].mockResolvedValue(['u2']);
        await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(repository.createRequest).not.toHaveBeenCalled();
      },
    );

    // ADR-0026: only an active account asks; a restricted one may still be
    // found and accept.
    it('refuses a sender whose account is not active', async () => {
      const { repository, service } = reachableStranger();
      repository.isActive.mockResolvedValue(false);
      await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(repository.isActive).toHaveBeenCalledWith('u1');
      expect(repository.createRequest).not.toHaveBeenCalled();
    });

    it('refuses a request between friends', async () => {
      const { repository, service } = reachableStranger();
      repository.areFriends.mockResolvedValue(true);
      await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(repository.createRequest).not.toHaveBeenCalled();
    });

    it.each([
      ['a second request', pending('u1', 'u2')],
      ['a counter-request', pending('u2', 'u1')],
    ])('refuses %s while one waits', async (_case, request) => {
      const { repository, service } = reachableStranger();
      repository.findPendingRequestBetween.mockResolvedValue(request);
      await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(repository.createRequest).not.toHaveBeenCalled();
    });

    it('turns a request that lost the race in the database into a conflict', async () => {
      const { repository, service } = reachableStranger();
      repository.createRequest.mockRejectedValue(
        new PendingRequestExistsError(),
      );
      await expect(service.sendRequest(me, 'u2')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('passes any other failure on', async () => {
      const { repository, service } = reachableStranger();
      const failure = new Error('db down');
      repository.createRequest.mockRejectedValue(failure);
      await expect(service.sendRequest(me, 'u2')).rejects.toBe(failure);
    });
  });

  describe('withdrawRequest', () => {
    it('takes back my pending request, leaving no relation', async () => {
      const { repository, service } = setup();
      repository.withdrawPendingRequest.mockResolvedValue('r1');
      await expect(service.withdrawRequest(me, 'u2')).resolves.toBe('none');
      expect(repository.withdrawPendingRequest).toHaveBeenCalledWith(
        'u1',
        'u2',
        expect.any(Date),
      );
    });

    it("removes the recipient's notification of it", async () => {
      const { repository, notifications, service } = setup();
      repository.withdrawPendingRequest.mockResolvedValue('r1');
      await service.withdrawRequest(me, 'u2');
      expect(
        notifications.removeFriendRequestNotifications,
      ).toHaveBeenCalledWith({ id: 'r1' });
    });

    // Never sent, already decided, or it is the other one asking me.
    it('answers a conflict when I have no pending request to the person', async () => {
      const { repository, notifications, service } = setup();
      repository.withdrawPendingRequest.mockResolvedValue(null);
      await expect(service.withdrawRequest(me, 'u2')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(
        notifications.removeFriendRequestNotifications,
      ).not.toHaveBeenCalled();
    });

    it('refuses oneself, without asking', async () => {
      const { repository, service } = setup();
      await expect(service.withdrawRequest(me, 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.withdrawPendingRequest).not.toHaveBeenCalled();
    });
  });

  describe('listReceivedRequests', () => {
    const aReceived = (id: string): StoredFriendRequest => ({
      id,
      requestedAt: new Date('2026-11-15T10:00:00Z'),
      sender: {
        id: `s-${id}`,
        name: `Sender ${id}`,
        image: null,
      },
    });

    it('asks for a page of the requests waiting for me', async () => {
      const { repository, service } = setup();
      repository.listReceivedRequests.mockResolvedValue({
        items: [],
        total: 0,
      });
      await expect(service.listReceivedRequests(me, 0)).resolves.toEqual({
        items: [],
        total: 0,
        nextOffset: null,
      });
      expect(repository.listReceivedRequests).toHaveBeenCalledWith(
        'u1',
        0,
        RECEIVED_FRIEND_REQUESTS_PAGE_SIZE,
        [],
      );
    });

    // What cannot be decided (404) is not listed or counted.
    it('leaves out the requests of people blocked with me, either way', async () => {
      const { repository, blocks, service } = setup();
      blocks.hiddenFor.mockResolvedValue(['b1']);
      blocks.hiddenFrom.mockResolvedValue(['b2', 'b1']);
      repository.listReceivedRequests.mockResolvedValue({
        items: [],
        total: 0,
      });
      repository.countReceivedRequests.mockResolvedValue(0);

      await service.listReceivedRequests(me, 0);
      await service.countReceivedRequests(me);

      expect(repository.listReceivedRequests).toHaveBeenCalledWith(
        'u1',
        0,
        RECEIVED_FRIEND_REQUESTS_PAGE_SIZE,
        ['b1', 'b2'],
      );
      expect(repository.countReceivedRequests).toHaveBeenCalledWith('u1', [
        'b1',
        'b2',
      ]);
    });

    it('says where the next page starts while more wait', async () => {
      const { repository, service } = setup();
      const items = Array.from(
        { length: RECEIVED_FRIEND_REQUESTS_PAGE_SIZE },
        (_, index) => aReceived(String(index)),
      );
      repository.listReceivedRequests.mockResolvedValue({ items, total: 45 });
      await expect(service.listReceivedRequests(me, 20)).resolves.toMatchObject(
        { total: 45, nextOffset: 40 },
      );
    });

    it("gives each sender's premium badge, asked for the whole page at once", async () => {
      const { repository, premium, service } = setup();
      premium.premiumAmong.mockResolvedValue(new Set(['s-b']));
      repository.listReceivedRequests.mockResolvedValue({
        items: [aReceived('a'), aReceived('b')],
        total: 2,
      });

      const page = await service.listReceivedRequests(me, 0);

      expect(page.items.map((item) => item.sender.isPremium)).toEqual([
        false,
        true,
      ]);
      expect(premium.premiumAmong).toHaveBeenCalledTimes(1);
      expect(premium.premiumAmong).toHaveBeenCalledWith(['s-a', 's-b']);
    });

    it('has no next page after the last one', async () => {
      const { repository, service } = setup();
      repository.listReceivedRequests.mockResolvedValue({
        items: [aReceived('a')],
        total: 21,
      });
      await expect(service.listReceivedRequests(me, 20)).resolves.toMatchObject(
        { nextOffset: null },
      );
    });
  });

  describe.each([
    ['acceptRequest', 'acceptPendingRequest', 'friends'],
    ['rejectRequest', 'rejectPendingRequest', 'none'],
  ] as const)('%s', (method, repositoryMethod, relation) => {
    const reachableSender = (): ReturnType<typeof setup> => {
      const context = setup();
      context.repository.isReachable.mockResolvedValue(true);
      context.repository[repositoryMethod].mockResolvedValue('r1');
      return context;
    };

    it('decides the pending request the sender sent me', async () => {
      const { repository, service } = reachableSender();
      await expect(service[method](me, 'u2')).resolves.toBe(relation);
      expect(repository[repositoryMethod]).toHaveBeenCalledWith(
        'u2',
        'u1',
        expect.any(Date),
      );
    });

    it('marks my notification of the request read', async () => {
      const { notifications, service } = reachableSender();
      await service[method](me, 'u2');
      expect(
        notifications.markFriendRequestNotificationRead,
      ).toHaveBeenCalledWith(me, { id: 'r1' });
    });

    it('answers a conflict when nothing waits (decided elsewhere, withdrawn)', async () => {
      const { repository, notifications, service } = reachableSender();
      repository[repositoryMethod].mockResolvedValue(null);
      await expect(service[method](me, 'u2')).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(
        notifications.markFriendRequestNotificationRead,
      ).not.toHaveBeenCalled();
      expect(notifications.notifyFriendRequestAccepted).not.toHaveBeenCalled();
    });

    it('refuses oneself, without asking', async () => {
      const { repository, service } = reachableSender();
      await expect(service[method](me, 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository[repositoryMethod]).not.toHaveBeenCalled();
    });

    it('answers not found for a blocked or deleted sender', async () => {
      const { repository, service } = reachableSender();
      repository.isReachable.mockResolvedValue(false);
      await expect(service[method](me, 'u2')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository[repositoryMethod]).not.toHaveBeenCalled();
    });

    // Nothing passes between a blocked pair, either way.
    it.each(['hiddenFor', 'hiddenFrom'] as const)(
      'answers not found when the pair is blocked (%s)',
      async (side) => {
        const { repository, blocks, service } = reachableSender();
        blocks[side].mockResolvedValue(['u2']);
        await expect(service[method](me, 'u2')).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(blocks[side]).toHaveBeenCalledWith('u1');
        expect(repository[repositoryMethod]).not.toHaveBeenCalled();
      },
    );
  });

  it('counts the requests waiting for me', async () => {
    const { repository, service } = setup();
    repository.countReceivedRequests.mockResolvedValue(3);
    await expect(service.countReceivedRequests(me)).resolves.toBe(3);
    expect(repository.countReceivedRequests).toHaveBeenCalledWith('u1', []);
  });

  it('tells the sender their request was accepted', async () => {
    const { repository, notifications, service } = setup();
    repository.isReachable.mockResolvedValue(true);
    repository.acceptPendingRequest.mockResolvedValue('r1');
    await service.acceptRequest(me, 'u2');
    expect(notifications.notifyFriendRequestAccepted).toHaveBeenCalledWith({
      request: { id: 'r1' },
      senderId: 'u2',
      acceptedBy: me,
    });
  });

  it('tells nobody about a rejection', async () => {
    const { repository, notifications, service } = setup();
    repository.isReachable.mockResolvedValue(true);
    repository.rejectPendingRequest.mockResolvedValue('r1');
    await service.rejectRequest(me, 'u2');
    expect(notifications.notifyFriendRequestAccepted).not.toHaveBeenCalled();
    expect(notifications.notifyFriendRequest).not.toHaveBeenCalled();
  });

  // ADR-0022: the clean-up of a block by an administrator.
  describe('countFriends', () => {
    it('counts the friends of the list, without people blocked either way', async () => {
      const { repository, blocks, service } = setup();
      blocks.hiddenFor.mockResolvedValue(['b1']);
      blocks.hiddenFrom.mockResolvedValue(['b2']);
      repository.countFriends.mockResolvedValue(12);

      await expect(service.countFriends(me)).resolves.toBe(12);
      expect(repository.countFriends).toHaveBeenCalledWith('u1', ['b1', 'b2']);
    });
  });

  describe('listFriends', () => {
    const aFriend = (id: string): StoredFriend => ({
      id,
      name: `Friend ${id}`,
      image: null,
      friendsSince: new Date('2026-11-15T10:00:00Z'),
    });

    it('asks for a page in the order chosen, without people blocked either way', async () => {
      const { repository, blocks, premium, service } = setup();
      premium.premiumAmong.mockResolvedValue(new Set(['u2']));
      blocks.hiddenFor.mockResolvedValue(['b1']);
      blocks.hiddenFrom.mockResolvedValue(['b2', 'b1']);
      repository.listFriends.mockResolvedValue({
        items: [aFriend('u2')],
        total: 1,
      });

      await expect(service.listFriends(me, 'name_desc', 0)).resolves.toEqual({
        // ADR-0041: with the premium badge.
        items: [{ ...aFriend('u2'), isPremium: true }],
        total: 1,
        nextOffset: null,
      });
      expect(repository.listFriends).toHaveBeenCalledWith(
        'u1',
        'name_desc',
        0,
        FRIENDS_PAGE_SIZE,
        ['b1', 'b2'],
      );
    });

    it('says where the next page starts', async () => {
      const { repository, service } = setup();
      repository.listFriends.mockResolvedValue({
        items: Array.from({ length: FRIENDS_PAGE_SIZE }, (_, i) =>
          aFriend(`u${i + 2}`),
        ),
        total: 45,
      });

      await expect(
        service.listFriends(me, 'newest', 20),
      ).resolves.toMatchObject({ total: 45, nextOffset: 40 });
    });

    it('has no next page when nothing came back', async () => {
      const { repository, service } = setup();
      repository.listFriends.mockResolvedValue({ items: [], total: 3 });

      await expect(
        service.listFriends(me, 'oldest', 60),
      ).resolves.toMatchObject({ nextOffset: null });
    });
  });

  describe('removeFriend', () => {
    it('removes the friendship for both, silently', async () => {
      const { repository, notifications, service } = setup();
      repository.removeFriendship.mockResolvedValue(true);

      await expect(service.removeFriend(me, 'u2')).resolves.toBe('none');
      expect(repository.removeFriendship).toHaveBeenCalledWith('u1', 'u2');
      expect(notifications.notifyFriendRequest).not.toHaveBeenCalled();
      expect(notifications.notifyFriendRequestAccepted).not.toHaveBeenCalled();
    });

    it('answers the same when they were no longer friends', async () => {
      const { repository, service } = setup();
      repository.removeFriendship.mockResolvedValue(false);

      await expect(service.removeFriend(me, 'u2')).resolves.toBe('none');
    });

    it('refuses oneself', async () => {
      const { repository, service } = setup();

      await expect(service.removeFriend(me, 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.removeFriendship).not.toHaveBeenCalled();
    });
  });

  describe('friendIdsShowingEvents', () => {
    it.each([
      ['upcoming', 'friendsSeeUpcomingEvents'],
      ['past', 'friendsSeeEventHistory'],
    ] as const)('filters %s events by %s', async (period, switchName) => {
      const { repository, service } = setup();
      repository.findFriendIdsAllowing.mockResolvedValue(['u2']);

      await expect(
        service.friendIdsShowingEvents('u1', period),
      ).resolves.toEqual(['u2']);
      expect(repository.findFriendIdsAllowing).toHaveBeenCalledWith(
        'u1',
        switchName,
      );
    });
  });

  describe('friendVisibilityFor', () => {
    it("gives the friend's switches", async () => {
      const { repository, service } = setup();
      const visibility = {
        friendsSeeEventHistory: true,
        friendsSeeUpcomingEvents: false,
      };
      repository.findFriendVisibility.mockResolvedValue(visibility);

      await expect(service.friendVisibilityFor('u1', 'u2')).resolves.toBe(
        visibility,
      );
    });

    it('is nothing for oneself', async () => {
      const { repository, service } = setup();

      await expect(service.friendVisibilityFor('u1', 'u1')).resolves.toBeNull();
      expect(repository.findFriendVisibility).not.toHaveBeenCalled();
    });
  });

  describe('removeBlockedPair', () => {
    it('ends the friendship and the pending requests of the pair', async () => {
      const { repository, service } = setup();
      repository.removeBlockedPair.mockResolvedValue();
      const now = new Date('2030-01-01T12:00:00Z');
      await service.removeBlockedPair('u1', 'u2', now);
      expect(repository.removeBlockedPair).toHaveBeenCalledWith(
        'u1',
        'u2',
        now,
      );
    });

    it('does nothing for one person, without asking', async () => {
      const { repository, service } = setup();
      await service.removeBlockedPair('u1', 'u1');
      expect(repository.removeBlockedPair).not.toHaveBeenCalled();
    });
  });

  describe('friendIdsOf', () => {
    it('leaves out friends blocked with the user either way', async () => {
      const { repository, blocks, service } = setup();
      repository.findFriendIds.mockResolvedValue(['u2', 'u3', 'u4']);
      blocks.hiddenFor.mockResolvedValue(['u3']);
      blocks.hiddenFrom.mockResolvedValue(['u4']);
      await expect(service.friendIdsOf('u1')).resolves.toEqual(['u2']);
    });
  });

  describe('isFriend', () => {
    const visibility = {
      friendsSeeEventHistory: true,
      friendsSeeUpcomingEvents: false,
    };

    it('says yes for a friend', async () => {
      const { repository, service } = setup();
      repository.findFriendVisibility.mockResolvedValue(visibility);
      await expect(service.isFriend('u1', 'u2')).resolves.toBe(true);
    });

    it('says no without a friendship, or when the account no longer counts', async () => {
      const { repository, service } = setup();
      repository.findFriendVisibility.mockResolvedValue(null);
      await expect(service.isFriend('u1', 'u2')).resolves.toBe(false);
    });

    it('says no while a block stands between them', async () => {
      const { repository, blocks, service } = setup();
      repository.findFriendVisibility.mockResolvedValue(visibility);
      blocks.hiddenFrom.mockResolvedValue(['u2']);
      await expect(service.isFriend('u1', 'u2')).resolves.toBe(false);
    });

    it('is never friends with oneself, without asking', async () => {
      const { repository, service } = setup();
      await expect(service.isFriend('u1', 'u1')).resolves.toBe(false);
      expect(repository.findFriendVisibility).not.toHaveBeenCalled();
    });
  });
});
