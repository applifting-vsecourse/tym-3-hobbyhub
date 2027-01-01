import {
  EmailOutbox,
  InjectEmailOutbox,
} from '@/core/email/outbox/email-outbox.interface';
import {
  disabledTopicsOf,
  disabledTypesWith,
  typesOfTopic,
} from '@/modules/notification/domain/email-settings';
import { NotificationType } from '@/modules/notification/domain/notification';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { apiError } from '@/shared/http/api-error';
import { EmailTopic } from '@/shared/unsubscribe/email-topics';
import { readUnsubscribeToken } from '@/shared/unsubscribe/unsubscribe-link';
import { HttpStatus, Injectable } from '@nestjs/common';

/**
 * ADR-0059: which e-mails the user does not want. The bell shows all of them,
 * except promotions: whoever switched those off is not invited (ADR-0060).
 */
@Injectable()
export class EmailSettingsService {
  constructor(
    private readonly repository: NotificationRepository,
    @InjectEmailOutbox() private readonly outbox: EmailOutbox,
    private readonly config: Config,
  ) {}

  async getDisabledTopics(user: Identity): Promise<EmailTopic[]> {
    return disabledTopicsOf(await this.repository.disabledTypesOf(user.id));
  }

  /** ADR-0060: who does not want e-mails about the topic, for its sender. */
  usersWithout(topic: EmailTopic): Promise<string[]> {
    return this.repository.userIdsWithDisabled(typesOfTopic(topic));
  }

  async saveDisabledTopics(
    user: Identity,
    topics: readonly EmailTopic[],
  ): Promise<EmailTopic[]> {
    const types = disabledTypesWith(
      await this.repository.disabledTypesOf(user.id),
      topics,
    );
    await this.repository.saveDisabledTypes(user.id, types);
    await this.withdrawWaiting(user.id, types);
    return disabledTopicsOf(types);
  }

  /** ADR-0061: whose it is comes from the signature, whoever opens the link. */
  async unsubscribe(token: string): Promise<EmailTopic> {
    const unsubscription = readUnsubscribeToken(token, this.config);
    if (!unsubscription) {
      throw apiError(HttpStatus.BAD_REQUEST, ['INVALID_UNSUBSCRIBE_LINK'], {
        message: 'The unsubscribe link is not valid',
      });
    }
    const { userId, topic } = unsubscription;
    const types = typesOfTopic(topic);
    await this.repository.disableTypes(userId, types);
    await this.withdrawWaiting(userId, types);
    return topic;
  }

  // An e-mail may wait for the daily budget for hours; one that came after
  // switching it off would look as if it had not worked.
  private async withdrawWaiting(
    userId: string,
    types: readonly NotificationType[],
  ): Promise<void> {
    await this.outbox.withdraw(
      await this.repository.idsWithWaitingEmail(userId, types),
    );
  }
}
