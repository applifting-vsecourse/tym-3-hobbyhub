import { notificationsValidationPipe } from '@/modules/notification/controllers/notifications-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import {
  ChangeNotificationSettingDto,
  NotificationSettingParam,
} from './change-notification-setting.dto';

const validateBody = (body: unknown): Promise<unknown> =>
  notificationsValidationPipe.transform(body, {
    type: 'body',
    metatype: ChangeNotificationSettingDto,
  }) as Promise<unknown>;

const validateType = (type: string): Promise<unknown> =>
  notificationsValidationPipe.transform(
    { type },
    { type: 'param', metatype: NotificationSettingParam },
  ) as Promise<unknown>;

describe('changing a notification setting', () => {
  it('takes on or off', async () => {
    await expect(validateBody({ isEnabled: false })).resolves.toEqual({
      isEnabled: false,
    });
  });

  it.each([
    ['nothing', {}],
    ['a word', { isEnabled: 'false' }],
    ['someone else named in the body', { isEnabled: false, userId: 'u2' }],
  ])('refuses %s', async (_, body) => {
    await expect(validateBody(body)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('takes only a type that has a switch', async () => {
    await expect(validateType('EVENT_PROMOTED')).resolves.toEqual({
      type: 'EVENT_PROMOTED',
    });
    await expect(validateType('EVENT_CANCELLED')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
