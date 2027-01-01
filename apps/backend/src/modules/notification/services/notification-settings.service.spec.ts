import { NotificationSettingsRepository } from '@/modules/notification/repositories/notification-settings.repository';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { NotificationEmailsService } from '@/modules/notification/services/notification-emails.service';
import { Config } from '@/shared/config/config.service';
import { unsubscribeTokenOf } from '@/shared/unsubscribe/unsubscribe-link';
import { mock, MockProxy } from 'jest-mock-extended';
import { NotificationSettingsService } from './notification-settings.service';

const config = { betterAuthSecret: 'secret' } as Config;

describe('NotificationSettingsService', () => {
  let settings: MockProxy<NotificationSettingsRepository>;
  let notifications: MockProxy<NotificationRepository>;
  let emails: MockProxy<NotificationEmailsService>;
  let service: NotificationSettingsService;

  beforeEach(() => {
    settings = mock<NotificationSettingsRepository>();
    notifications = mock<NotificationRepository>();
    notifications.findIdsOfRecipient.mockResolvedValue(['n1', 'n2']);
    emails = mock<NotificationEmailsService>();
    service = new NotificationSettingsService(
      settings,
      notifications,
      emails,
      config,
    );
  });

  it('switches off and takes back what still waits to be sent', async () => {
    await service.change(
      { id: 'u1' },
      { type: 'EVENT_PROMOTED', isEnabled: false },
    );

    expect(settings.disable).toHaveBeenCalledWith('u1', 'EVENT_PROMOTED');
    expect(notifications.findIdsOfRecipient).toHaveBeenCalledWith(
      'u1',
      'EVENT_PROMOTED',
    );
    expect(emails.withdrawFor).toHaveBeenCalledWith(['n1', 'n2']);
  });

  it('switches on', async () => {
    await service.change(
      { id: 'u1' },
      { type: 'EVENT_PROMOTED', isEnabled: true },
    );

    expect(settings.enable).toHaveBeenCalledWith('u1', 'EVENT_PROMOTED');
    expect(emails.withdrawFor).not.toHaveBeenCalled();
  });

  it('unsubscribes whoever the link was signed for', async () => {
    const token = unsubscribeTokenOf(
      { userId: 'u7', type: 'EVENT_PROMOTED' },
      config,
    );

    await expect(service.unsubscribe(token)).resolves.toEqual({
      type: 'EVENT_PROMOTED',
      isEnabled: false,
    });
    expect(settings.disable).toHaveBeenCalledWith('u7', 'EVENT_PROMOTED');
    expect(emails.withdrawFor).toHaveBeenCalledWith(['n1', 'n2']);
  });

  it('refuses a damaged link and changes nothing', async () => {
    const token = unsubscribeTokenOf(
      { userId: 'u7', type: 'EVENT_PROMOTED' },
      config,
    );

    await expect(service.unsubscribe(`x${token}`)).rejects.toMatchObject({
      response: { statusCode: 400, code: 'INVALID_UNSUBSCRIBE_LINK' },
    });
    expect(settings.disable).not.toHaveBeenCalled();
  });
});
