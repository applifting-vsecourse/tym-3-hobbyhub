import { directMessagesValidationPipe } from '@/modules/direct-message/controllers/direct-messages-validation.pipe';
import { DIRECT_MESSAGE_MAX_LENGTH } from '@/modules/direct-message/domain/direct-message';
import { MESSAGE_REACTIONS } from '@/modules/direct-message/domain/message-reactions';
import { BadRequestException } from '@nestjs/common';
import { ListConversationsQuery } from './list-conversations.query';
import { ListDirectMessagesQuery } from './list-direct-messages.query';
import { ReactToMessageDto } from './react-to-message.dto';
import { SendDirectMessageDto } from './send-direct-message.dto';

// What the endpoints do with a body or a query before the handler sees it.
const validate = <T>(
  metatype: new () => T,
  value: Record<string, unknown>,
  type: 'body' | 'query' = 'body',
): Promise<T> =>
  directMessagesValidationPipe.transform(value, {
    type,
    metatype,
  }) as Promise<T>;

const refuses = (
  metatype: new () => unknown,
  value: Record<string, unknown>,
  type: 'body' | 'query' = 'body',
): Promise<void> =>
  expect(validate(metatype, value, type)).rejects.toBeInstanceOf(
    BadRequestException,
  );

describe('SendDirectMessageDto', () => {
  it('takes a message', async () => {
    await expect(
      validate(SendDirectMessageDto, { body: 'Jdeš ve čtvrtek?' }),
    ).resolves.toEqual({ body: 'Jdeš ve čtvrtek?' });
  });

  it('requires a message', async () => {
    await refuses(SendDirectMessageDto, {});
    await refuses(SendDirectMessageDto, { body: 42 });
    await refuses(SendDirectMessageDto, { body: '' });
  });

  it('trims the message and refuses one of whitespace only', async () => {
    await expect(
      validate(SendDirectMessageDto, { body: '  Ahoj,\n\nsraz v 18:00. \n' }),
    ).resolves.toEqual({ body: 'Ahoj,\n\nsraz v 18:00.' });
    await refuses(SendDirectMessageDto, { body: ' \n\t ' });
  });

  it('counts characters like the database does', async () => {
    const atMax = '🏐'.repeat(DIRECT_MESSAGE_MAX_LENGTH);
    await expect(
      validate(SendDirectMessageDto, { body: atMax }),
    ).resolves.toEqual({ body: atMax });
    await refuses(SendDirectMessageDto, { body: `${atMax}x` });
  });
});

describe('SendDirectMessageDto, a reply', () => {
  it('takes the id of the message answered', async () => {
    await expect(
      validate(SendDirectMessageDto, { body: 'Jdu', replyToId: 'm1' }),
    ).resolves.toEqual({ body: 'Jdu', replyToId: 'm1' });
  });

  it('refuses an empty or overlong id', async () => {
    await refuses(SendDirectMessageDto, { body: 'Jdu', replyToId: '' });
    await refuses(SendDirectMessageDto, {
      body: 'Jdu',
      replyToId: 'x'.repeat(65),
    });
  });
});

describe('ReactToMessageDto', () => {
  it.each(MESSAGE_REACTIONS)('takes %s', async (reaction) => {
    await expect(validate(ReactToMessageDto, { reaction })).resolves.toEqual({
      reaction,
    });
  });

  it('refuses anything not on offer', async () => {
    await refuses(ReactToMessageDto, {});
    await refuses(ReactToMessageDto, { reaction: '👍' });
    await refuses(ReactToMessageDto, { reaction: ['HEART'] });
  });

  it('offers only keys the column holds', () => {
    expect(MESSAGE_REACTIONS.filter((key) => key.length > 32)).toEqual([]);
  });
});

describe('ListConversationsQuery', () => {
  it('starts at the first page', async () => {
    await expect(
      validate(ListConversationsQuery, {}, 'query'),
    ).resolves.toMatchObject({ offset: 0 });
  });

  it('takes an offset and refuses a negative one', async () => {
    await expect(
      validate(ListConversationsQuery, { offset: '20' }, 'query'),
    ).resolves.toMatchObject({ offset: 20 });
    await refuses(ListConversationsQuery, { offset: '-1' }, 'query');
    await refuses(ListConversationsQuery, { offset: 'x' }, 'query');
  });
});

describe('ListDirectMessagesQuery', () => {
  it('takes the id of the oldest message loaded, or nothing', async () => {
    await expect(
      validate(ListDirectMessagesQuery, {}, 'query'),
    ).resolves.toEqual({});
    await expect(
      validate(ListDirectMessagesQuery, { before: 'm1' }, 'query'),
    ).resolves.toEqual({ before: 'm1' });
  });

  it('refuses an empty or overlong cursor', async () => {
    await refuses(ListDirectMessagesQuery, { before: '' }, 'query');
    await refuses(ListDirectMessagesQuery, { before: 'x'.repeat(65) }, 'query');
  });
});
