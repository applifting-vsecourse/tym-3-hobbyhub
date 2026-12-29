import { friendsValidationPipe } from '@/modules/friendship/controllers/friends-validation.pipe';
import { FRIEND_SEARCH_MAX_LENGTH } from '@/modules/friendship/domain/friendship';
import { BadRequestException } from '@nestjs/common';
import {
  FriendPageResponseDto,
  FriendResponseDto,
  FriendSearchItemResponseDto,
  FriendSearchPageResponseDto,
  ReceivedFriendRequestPageResponseDto,
  ReceivedFriendRequestResponseDto,
} from './friends.response.dto';
import { ListFriendsQuery } from './list-friends.query';
import { ListReceivedFriendRequestsQuery } from './list-received-friend-requests.query';
import { SearchFriendsQuery } from './search-friends.query';
import { SendFriendRequestDto } from './send-friend-request.dto';

const validate = (
  metatype:
    | typeof SearchFriendsQuery
    | typeof SendFriendRequestDto
    | typeof ListReceivedFriendRequestsQuery
    | typeof ListFriendsQuery,
  value: unknown,
  type: 'query' | 'body',
): Promise<unknown> =>
  friendsValidationPipe.transform(value, { type, metatype });

describe('SearchFriendsQuery', () => {
  it('trims the text and starts at the first page', async () => {
    await expect(
      validate(SearchFriendsQuery, { q: '  nov ' }, 'query'),
    ).resolves.toMatchObject({ q: 'nov', offset: 0 });
  });

  it('reads the offset from the address', async () => {
    await expect(
      validate(SearchFriendsQuery, { q: 'nov', offset: '20' }, 'query'),
    ).resolves.toMatchObject({ offset: 20 });
  });

  it('allows the last page within the 100 people', async () => {
    await expect(
      validate(SearchFriendsQuery, { q: 'nov', offset: '80' }, 'query'),
    ).resolves.toMatchObject({ offset: 80 });
  });

  it.each([
    [{}],
    [{ q: 'n' }],
    [{ q: ' n ' }],
    [{ q: 'x'.repeat(FRIEND_SEARCH_MAX_LENGTH + 1) }],
    [{ q: 'nov', offset: '-1' }],
    // No page past the 100th person.
    [{ q: 'nov', offset: '100' }],
    [{ q: 'nov', offset: 'abc' }],
    [{ q: 'nov', email: 'libor@example.com' }],
  ])('refuses %j', async (query) => {
    await expect(
      validate(SearchFriendsQuery, query, 'query'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('SendFriendRequestDto', () => {
  it('accepts the recipient', async () => {
    await expect(
      validate(SendFriendRequestDto, { recipientId: 'u2' }, 'body'),
    ).resolves.toMatchObject({ recipientId: 'u2' });
  });

  // The sender comes from the session; a body that names one is refused.
  it.each([
    [{}],
    [{ recipientId: '' }],
    [{ recipientId: 'u2', senderId: 'u3' }],
  ])('refuses %j', async (body) => {
    await expect(
      validate(SendFriendRequestDto, body, 'body'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('FriendSearchPageResponseDto', () => {
  it('carries only the public profile, never the e-mail', () => {
    // Even a row with private columns spread in must not reach the response.
    const person = {
      id: 'u2',
      name: 'NovyHrac',
      image: null,
      relation: 'none',
      isPremium: false,
      email: 'libor@example.com',
      birthYear: 1990,
    } as unknown as FriendSearchItemResponseDto;
    const response = FriendSearchPageResponseDto.fromDomain({
      items: [person],
      nextOffset: null,
      isCapped: false,
    });
    expect(Object.keys(response.items[0]).sort()).toEqual([
      'id',
      'image',
      'isPremium',
      'name',
      'relation',
    ]);
  });
});

describe('ListReceivedFriendRequestsQuery', () => {
  it('starts at the first page', async () => {
    await expect(
      validate(ListReceivedFriendRequestsQuery, {}, 'query'),
    ).resolves.toMatchObject({ offset: 0 });
  });

  it('reads the offset from the address', async () => {
    await expect(
      validate(ListReceivedFriendRequestsQuery, { offset: '20' }, 'query'),
    ).resolves.toMatchObject({ offset: 20 });
  });

  it.each([[{ offset: '-1' }], [{ offset: 'abc' }], [{ status: 'ACCEPTED' }]])(
    'refuses %j',
    async (query) => {
      await expect(
        validate(ListReceivedFriendRequestsQuery, query, 'query'),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});

describe('ReceivedFriendRequestPageResponseDto', () => {
  it('carries only the public profile of the sender, never the e-mail', () => {
    const request = {
      id: 'r1',
      requestedAt: new Date('2026-11-15T10:00:00Z'),
      sender: {
        id: 'u2',
        name: 'Libor',
        image: null,
        isPremium: true,
        email: 'libor@example.com',
      },
      recipientId: 'u1',
    } as unknown as ReceivedFriendRequestResponseDto;
    const response = ReceivedFriendRequestPageResponseDto.fromDomain({
      items: [request],
      total: 1,
      nextOffset: null,
    });
    expect(Object.keys(response.items[0]).sort()).toEqual([
      'id',
      'requestedAt',
      'sender',
    ]);
    expect(Object.keys(response.items[0].sender).sort()).toEqual([
      'id',
      'image',
      'isPremium',
      'name',
    ]);
  });
});

describe('ListFriendsQuery', () => {
  it('starts at the first page, newest friendship first', async () => {
    await expect(
      validate(ListFriendsQuery, {}, 'query'),
    ).resolves.toMatchObject({ sort: 'newest', offset: 0 });
  });

  it.each(['newest', 'oldest', 'name_asc', 'name_desc'])(
    'takes the order %s',
    async (sort) => {
      await expect(
        validate(ListFriendsQuery, { sort, offset: '20' }, 'query'),
      ).resolves.toMatchObject({ sort, offset: 20 });
    },
  );

  it.each([
    [{ sort: 'email' }],
    [{ sort: 'createdAt DESC' }],
    [{ offset: '-1' }],
    [{ userId: 'u2' }],
  ])('refuses %j', async (query) => {
    await expect(
      validate(ListFriendsQuery, query, 'query'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('FriendPageResponseDto', () => {
  it('carries only the public profile and since when, never the e-mail', () => {
    const friend = {
      id: 'u2',
      name: 'Libor',
      image: null,
      friendsSince: new Date('2026-11-15T10:00:00Z'),
      isPremium: false,
      email: 'libor@example.com',
      friendsSeeUpcomingEvents: true,
    } as unknown as FriendResponseDto;
    const response = FriendPageResponseDto.fromDomain({
      items: [friend],
      total: 1,
      nextOffset: null,
    });
    expect(Object.keys(response.items[0]).sort()).toEqual([
      'friendsSince',
      'id',
      'image',
      'isPremium',
      'name',
    ]);
  });
});
