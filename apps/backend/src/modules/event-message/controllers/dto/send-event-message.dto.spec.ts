import { eventMessagesValidationPipe } from '@/modules/event-message/controllers/event-messages-validation.pipe';
import { EVENT_MESSAGE_MAX_LENGTH } from '@/modules/event-message/domain/event-message';
import { EVENT_PARTICIPANTS_LIMIT } from '@/modules/event/domain/event';
import { BadRequestException } from '@nestjs/common';
import { SendEventMessageDto } from './send-event-message.dto';

// What the endpoint does with a request body before the handler sees it.
const validate = (
  body: Record<string, unknown>,
): Promise<SendEventMessageDto> =>
  eventMessagesValidationPipe.transform(body, {
    type: 'body',
    metatype: SendEventMessageDto,
  }) as Promise<SendEventMessageDto>;

const refuses = (body: Record<string, unknown>): Promise<void> =>
  expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);

describe('SendEventMessageDto', () => {
  it('takes a message for everyone', async () => {
    await expect(validate({ message: 'Vezměte si sálovky.' })).resolves.toEqual(
      { message: 'Vezměte si sálovky.' },
    );
  });

  it('takes a message for the people picked', async () => {
    await expect(
      validate({ message: 'Ahoj.', recipientIds: ['p1', 'p2'] }),
    ).resolves.toEqual({ message: 'Ahoj.', recipientIds: ['p1', 'p2'] });
  });

  it('requires a message', async () => {
    await refuses({});
    await refuses({ message: 42 });
    await refuses({ message: '' });
  });

  it('trims the message and refuses one of whitespace only', async () => {
    await expect(validate({ message: '  Ahoj.\n ' })).resolves.toEqual({
      message: 'Ahoj.',
    });
    await refuses({ message: ' \n\t ' });
  });

  it('keeps the line breaks inside the message', async () => {
    await expect(
      validate({ message: 'Ahoj,\n\nsraz v 18:00.' }),
    ).resolves.toEqual({ message: 'Ahoj,\n\nsraz v 18:00.' });
  });

  it('counts characters like the database does', async () => {
    const atMax = '🏐'.repeat(EVENT_MESSAGE_MAX_LENGTH);
    await expect(validate({ message: atMax })).resolves.toEqual({
      message: atMax,
    });
    await refuses({ message: `${atMax}x` });
  });

  it('refuses an empty pick: nobody to send to', async () => {
    await refuses({ message: 'Ahoj.', recipientIds: [] });
  });

  it('refuses a pick that is not a list of ids', async () => {
    await refuses({ message: 'Ahoj.', recipientIds: 'p1' });
    await refuses({ message: 'Ahoj.', recipientIds: [1, 2] });
    await refuses({ message: 'Ahoj.', recipientIds: [''] });
  });

  it('refuses the same person twice', async () => {
    await refuses({ message: 'Ahoj.', recipientIds: ['p1', 'p1'] });
  });

  it('refuses more people than an event can hold', async () => {
    const ids = Array.from(
      { length: EVENT_PARTICIPANTS_LIMIT + 1 },
      (_, index) => `p${index}`,
    );
    await refuses({ message: 'Ahoj.', recipientIds: ids });
  });

  it.each(['senderId', 'eventId', 'createdAt'])(
    'refuses %s, which the server decides',
    async (field) => {
      await refuses({ message: 'Ahoj.', [field]: 'x' });
    },
  );
});
