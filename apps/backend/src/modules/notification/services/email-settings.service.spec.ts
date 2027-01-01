import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { mock } from 'jest-mock-extended';
import { EmailSettingsService } from './email-settings.service';

const user = { id: 'u1' } as Identity;

describe('EmailSettingsService', () => {
  it("reads the user's own switches", async () => {
    const repository = mock<NotificationRepository>();
    repository.disabledTypesOf.mockResolvedValue(['EVENT_PROMOTED']);
    const service = new EmailSettingsService(repository);
    await expect(service.getDisabledTopics(user)).resolves.toEqual([
      'PROMOTIONS',
    ]);
    expect(repository.disabledTypesOf).toHaveBeenCalledWith('u1');
  });

  it('says who does not want a topic', async () => {
    const repository = mock<NotificationRepository>();
    repository.userIdsWithDisabled.mockResolvedValue(['u1', 'u2']);
    const service = new EmailSettingsService(repository);
    await expect(service.usersWithout('PROMOTIONS')).resolves.toEqual([
      'u1',
      'u2',
    ]);
    expect(repository.userIdsWithDisabled).toHaveBeenCalledWith([
      'EVENT_PROMOTED',
    ]);
  });

  it('stores the whole choice and answers with it', async () => {
    const repository = mock<NotificationRepository>();
    repository.disabledTypesOf.mockResolvedValue(['EVENT_PROMOTED']);
    const service = new EmailSettingsService(repository);
    await expect(
      service.saveDisabledTopics(user, ['FREE_SPOTS']),
    ).resolves.toEqual(['FREE_SPOTS']);
    expect(repository.saveDisabledTypes).toHaveBeenCalledWith('u1', [
      'SPOT_AVAILABLE',
    ]);
  });
});
