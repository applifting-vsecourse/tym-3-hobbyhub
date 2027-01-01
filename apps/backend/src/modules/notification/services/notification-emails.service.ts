import { randomUUID } from 'node:crypto';
import { OutgoingEmail } from '@/core/email/outbox/email-delivery';
import {
  EmailOutbox,
  InjectEmailOutbox,
} from '@/core/email/outbox/email-outbox.interface';
import { renderEmail } from '@/core/email/render';
import { NotificationEmail } from '@/core/email/templates/notification';
import {
  NotificationEmailContent,
  notificationEmailOf,
  NotificationForEmail,
} from '@/modules/notification/domain/notification-email';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Config } from '@/shared/config/config.service';
import { EmailTopic, emailTopicOf } from '@/shared/unsubscribe/email-topics';
import {
  unsubscribePageUrl,
  unsubscribeTokenOf,
} from '@/shared/unsubscribe/unsubscribe-link';
import { Injectable } from '@nestjs/common';

/**
 * ADR-0018: turns freshly recorded notifications into e-mails and
 * hands them to the outbox, one per notification. An address its owner has
 * not verified gets none: the row is kept as skipped, without HTML, and the
 * bell still shows the notification. A type the recipient switched off
 * (`disabledNotifications`) gets no e-mail at all; the bell keeps it. For a
 * promotion this is only a safety net: whoever switched them off is not among
 * its recipients (ADR-0060).
 */
@Injectable()
export class NotificationEmailsService {
  constructor(
    private readonly repository: NotificationRepository,
    @InjectEmailOutbox() private readonly outbox: EmailOutbox,
    private readonly config: Config,
  ) {}

  async queueFor(notificationIds: readonly string[]): Promise<void> {
    const notifications = await this.repository.findForEmail(notificationIds);
    // The e-mail names nobody, so every participant of a cancelled event
    // gets the same one: it is rendered once. Only the link to unsubscribe is
    // the recipient's own, so its token is filled in at the end.
    // What stands for it until then is random: the heading holds the event's
    // title, and an organizer who could write it there would get the tokens of
    // everyone who opens a link made of it.
    const tokenPlaceholder = randomUUID();
    const rendered = new Map<string, Promise<string>>();
    const htmlOf = async (
      { recipientId, type }: NotificationForEmail,
      content: NotificationEmailContent,
    ): Promise<string> => {
      const topic = emailTopicOf(type);
      const key = [topic, content.heading, content.path].join('\n');
      let html = rendered.get(key);
      if (!html) {
        html = this.render(content, topic, tokenPlaceholder);
        rendered.set(key, html);
      }
      if (topic === null) return html;
      const token = unsubscribeTokenOf(
        { userId: recipientId, topic },
        this.config,
      );
      return (await html).split(tokenPlaceholder).join(token);
    };

    const emails = await Promise.all(
      notifications.flatMap((notification) => {
        const content = notificationEmailOf(notification);
        if (!content) return [];
        if (
          notification.recipient.disabledNotifications.includes(
            notification.type,
          )
        ) {
          return [];
        }
        const verified = notification.recipient.emailVerified;
        const html = verified
          ? htmlOf(notification, content)
          : Promise.resolve('');
        return html.then((html): OutgoingEmail => ({
          kind: 'NOTIFICATION',
          critical: content.critical,
          recipientId: notification.recipientId,
          to: notification.recipient.email,
          subject: content.subject,
          html,
          notificationId: notification.id,
          ...(content.validUntil ? { validUntil: content.validUntil } : {}),
          ...(verified ? {} : { skipReason: 'UNVERIFIED' as const }),
        }));
      }),
    );
    await this.outbox.enqueue(emails);
  }

  // ADR-0034: what still waits in the queue is not sent any more.
  withdrawFor(notificationIds: readonly string[]): Promise<void> {
    return this.outbox.withdraw(notificationIds);
  }

  private render(
    content: NotificationEmailContent,
    topic: EmailTopic | null,
    unsubscribeToken: string,
  ): Promise<string> {
    return renderEmail(NotificationEmail, {
      heading: content.heading,
      body: content.body,
      buttonLabel: content.buttonLabel,
      url: `${this.config.frontendUrl}${content.path}`,
      notificationsUrl: `${this.config.frontendUrl}/notifications`,
      emailSettingsUrl: `${this.config.frontendUrl}/profile/settings/emails`,
      ...(topic && {
        unsubscribeUrl: unsubscribePageUrl(
          topic,
          unsubscribeToken,
          this.config,
        ),
      }),
    });
  }
}
