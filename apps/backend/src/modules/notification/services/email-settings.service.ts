import {
  disabledTopicsOf,
  disabledTypesWith,
  EmailTopic,
  typesOfTopic,
} from '@/modules/notification/domain/email-settings';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { Injectable } from '@nestjs/common';

/**
 * ADR-0059: which e-mails the user does not want. The bell shows all of them,
 * except promotions: whoever switched those off is not invited (ADR-0060).
 */
@Injectable()
export class EmailSettingsService {
  constructor(private readonly repository: NotificationRepository) {}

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
    return disabledTopicsOf(types);
  }
}
