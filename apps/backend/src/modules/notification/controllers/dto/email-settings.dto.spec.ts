import { notificationsValidationPipe } from '@/modules/notification/controllers/notifications-validation.pipe';
import { EmailSettingsDto } from './email-settings.dto';

const validate = (body: unknown): Promise<EmailSettingsDto> =>
  notificationsValidationPipe.transform(body, {
    type: 'body',
    metatype: EmailSettingsDto,
  }) as Promise<EmailSettingsDto>;

describe('EmailSettingsDto', () => {
  it.each([[[]], [['RATINGS', 'PROMOTIONS']]])(
    'takes %j',
    async (disabledTopics) => {
      await expect(validate({ disabledTopics })).resolves.toEqual({
        disabledTopics,
      });
    },
  );

  it.each([
    ['nothing', {}],
    ['a type that always comes', { disabledTopics: ['EVENT_CANCELLED'] }],
    ['a topic twice', { disabledTopics: ['RATINGS', 'RATINGS'] }],
    ['no list', { disabledTopics: 'RATINGS' }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toMatchObject({ status: 400 });
  });
});
