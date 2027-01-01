import { EmailOutbox } from '@/core/email/outbox/email-outbox.interface';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { unsubscribeTokenOf } from '@/shared/unsubscribe/unsubscribe-link';
import { mock, MockProxy } from 'jest-mock-extended';
import { EmailSettingsService } from './email-settings.service';

const user = { id: 'u1' } as Identity;
const config = { betterAuthSecret: 'secret' } as Config;

const setup = (): {
  service: EmailSettingsService;
  repository: MockProxy<NotificationRepository>;
  outbox: MockProxy<EmailOutbox>;
} => {
  const repository = mock<NotificationRepository>();
  repository.disabledTypesOf.mockResolvedValue(['EVENT_PROMOTED']);
  repository.idsWithWaitingEmail.mockResolvedValue(['n1']);
  const outbox = mock<EmailOutbox>();
  return {
    service: new EmailSettingsService(repository, outbox, config),
    repository,
    outbox,
  };
};

describe('EmailSettingsService', () => {
  it("reads the user's own switches", async () => {
    const { service, repository } = setup();
    await expect(service.getDisabledTopics(user)).resolves.toEqual([
      'PROMOTIONS',
    ]);
    expect(repository.disabledTypesOf).toHaveBeenCalledWith('u1');
  });

  it('says who does not want a topic', async () => {
    const { service, repository } = setup();
    repository.userIdsWithDisabled.mockResolvedValue(['u1', 'u2']);
    await expect(service.usersWithout('PROMOTIONS')).resolves.toEqual([
      'u1',
      'u2',
    ]);
    expect(repository.userIdsWithDisabled).toHaveBeenCalledWith([
      'EVENT_PROMOTED',
    ]);
  });

  it('stores the whole choice, answers with it and sends nothing that waits', async () => {
    const { service, repository, outbox } = setup();
    await expect(
      service.saveDisabledTopics(user, ['FREE_SPOTS']),
    ).resolves.toEqual(['FREE_SPOTS']);
    expect(repository.saveDisabledTypes).toHaveBeenCalledWith('u1', [
      'SPOT_AVAILABLE',
    ]);
    expect(repository.idsWithWaitingEmail).toHaveBeenCalledWith('u1', [
      'SPOT_AVAILABLE',
    ]);
    expect(outbox.withdraw).toHaveBeenCalledWith(['n1']);
  });

  // ADR-0061.
  it('unsubscribes whom the link was signed for, from its topic only', async () => {
    const { service, repository, outbox } = setup();
    const token = unsubscribeTokenOf(
      { userId: 'u7', topic: 'RATINGS' },
      config,
    );

    await expect(service.unsubscribe(token)).resolves.toBe('RATINGS');

    const types = ['RATING_PROMPT', 'HOSTED_RATING_PROMPT'];
    expect(repository.disableTypes).toHaveBeenCalledWith('u7', types);
    expect(repository.idsWithWaitingEmail).toHaveBeenCalledWith('u7', types);
    expect(outbox.withdraw).toHaveBeenCalledWith(['n1']);
  });

  it('refuses a link nobody signed and changes nothing', async () => {
    const { service, repository, outbox } = setup();
    await expect(service.unsubscribe('abc.def')).rejects.toMatchObject({
      status: 400,
      response: { code: 'INVALID_UNSUBSCRIBE_LINK' },
    });
    expect(repository.disableTypes).not.toHaveBeenCalled();
    expect(outbox.withdraw).not.toHaveBeenCalled();
  });
});
