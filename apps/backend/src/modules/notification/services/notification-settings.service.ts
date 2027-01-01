import {
  INVALID_UNSUBSCRIBE_LINK,
  NotificationSetting,
  notificationSettingsOf,
} from '@/modules/notification/domain/notification-settings';
import { NotificationSettingsRepository } from '@/modules/notification/repositories/notification-settings.repository';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { NotificationEmailsService } from '@/modules/notification/services/notification-emails.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { apiError } from '@/shared/http/api-error';
import {
  readUnsubscribeToken,
  SwitchableNotificationType,
} from '@/shared/unsubscribe/unsubscribe-link';
import { HttpStatus, Injectable } from '@nestjs/common';

/**
 * ADR-0059: switching a type of notification off and on, by the switch in
 * the settings or by the signed link in the e-mail.
 */
@Injectable()
export class NotificationSettingsService {
  constructor(
    private readonly settings: NotificationSettingsRepository,
    private readonly notifications: NotificationRepository,
    private readonly emails: NotificationEmailsService,
    private readonly config: Config,
  ) {}

  async listMine(user: Pick<Identity, 'id'>): Promise<NotificationSetting[]> {
    return notificationSettingsOf(await this.settings.findDisabled(user.id));
  }

  async change(
    user: Pick<Identity, 'id'>,
    setting: NotificationSetting,
  ): Promise<NotificationSetting> {
    if (setting.isEnabled) await this.settings.enable(user.id, setting.type);
    else await this.switchOff(user.id, setting.type);
    return setting;
  }

  /** Whose it is comes from the signature, whoever opens the link. */
  async unsubscribe(token: string): Promise<NotificationSetting> {
    const unsubscription = readUnsubscribeToken(token, this.config);
    if (!unsubscription) {
      throw apiError(HttpStatus.BAD_REQUEST, [INVALID_UNSUBSCRIBE_LINK], {
        message: 'The unsubscribe link is not valid',
      });
    }
    const { userId, type } = unsubscription;
    await this.switchOff(userId, type);
    return { type, isEnabled: false };
  }

  // An e-mail may wait for the daily budget for hours; one that came after
  // unsubscribing would look as if it had not worked.
  private async switchOff(
    userId: string,
    type: SwitchableNotificationType,
  ): Promise<void> {
    await this.settings.disable(userId, type);
    await this.emails.withdrawFor(
      await this.notifications.findIdsOfRecipient(userId, type),
    );
  }
}
