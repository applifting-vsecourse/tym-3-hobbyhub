import { Prisma } from '@/generated/prisma/client';
import { Inject } from '@nestjs/common';
import { OutgoingEmail } from './email-delivery';

/**
 * F-09.5, ADR-0018: where the app hands an e-mail over. It is not sent here:
 * the outbox keeps it and the poller sends it when the limits allow, again
 * after a temporary failure. Resolves once the e-mail is safely queued.
 */
export interface EmailOutbox {
  /**
   * With `tx`, the e-mails are queued in that transaction: they wait only if
   * it commits, and it fails if they cannot be queued (#296, ADR-0045).
   */
  enqueue(
    emails: readonly OutgoingEmail[],
    tx?: Prisma.TransactionClient,
  ): Promise<void>;
  /**
   * #300, ADR-0034: takes back the e-mails of these notifications that still
   * wait in the queue. One already sent, or being sent, stays.
   */
  withdraw(notificationIds: readonly string[]): Promise<void>;
}

export const EMAIL_OUTBOX = 'EmailOutbox';

export const InjectEmailOutbox = (): ParameterDecorator & PropertyDecorator =>
  Inject(EMAIL_OUTBOX);
