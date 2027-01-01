import { EmailService } from '@/core/email/interfaces/email-service.interface';
import { Config } from '@/shared/config/config.service';
import { emailTopicOf } from '@/shared/unsubscribe/email-topics';
import { oneClickUnsubscribeHeaders } from '@/shared/unsubscribe/unsubscribe-link';
import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  DAY_MS,
  DueEmail,
  EmailBudget,
  errorMessageOf,
  HOUR_MS,
  isExpired,
  isPermanentFailure,
  isSwitchedOff,
  MAX_ATTEMPTS,
  nextAttemptAt,
  sendableNow,
} from './email-delivery';
import { EmailDeliveryRepository } from './email-delivery.repository';

// How many due e-mails one pass looks at; the rest wait for the next pass.
const BATCH_SIZE = 20;

/**
 * ADR-0018: the poller. Every few seconds it sends what is due in the
 * outbox: critical e-mails first, within the daily budget and the cap per
 * recipient, and records how each attempt ended. One backend instance runs
 * it; two passes never overlap.
 */
@Injectable()
export class EmailDeliveryWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(EmailDeliveryWorker.name);
  private timer: NodeJS.Timeout | null = null;
  // The pass that is on, for the next one not to overlap it and for a stop to
  // wait for it.
  private pass: Promise<void> | null = null;
  private stopping = false;

  constructor(
    private readonly repository: EmailDeliveryRepository,
    @Inject('EmailService') private readonly emailService: EmailService,
    private readonly config: Config,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const released = await this.repository.releaseInterrupted();
    if (released > 0) {
      this.logger.warn(
        `${released} e-mail(s) interrupted by a restart go again`,
      );
    }
    this.timer = setInterval(() => {
      void this.tick();
    }, this.config.emailPollIntervalMs);
  }

  // A stop (every deploy) waits for the e-mail being sent and for the record of
  // how it ended; cut in between, it would go a second time after the start.
  // The rest of the batch stays in the outbox for the next backend.
  async onModuleDestroy(): Promise<void> {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.pass;
  }

  // One pass. Public so the tests drive it; never throws, the next pass
  // simply tries again.
  async tick(now: Date = new Date()): Promise<void> {
    if (this.pass || this.stopping) return;
    this.pass = this.runPass(now);
    await this.pass;
    this.pass = null;
  }

  private async runPass(now: Date): Promise<void> {
    try {
      await this.sendDue(now);
    } catch (error) {
      this.logger.error(
        `E-mail outbox pass failed: ${errorMessageOf(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private get budget(): EmailBudget {
    return {
      dailyLimit: this.config.emailDailyLimit,
      criticalReservePercent: this.config.emailCriticalReservePercent,
    };
  }

  private async sendDue(now: Date): Promise<void> {
    let sent = await this.repository.countSentSince(
      new Date(now.getTime() - DAY_MS),
    );
    const allowed = sendableNow(sent, this.budget);
    if (allowed === 'NONE') return;

    const due = await this.repository.findDue(now, {
      criticalOnly: allowed === 'CRITICAL_ONLY',
      limit: BATCH_SIZE,
    });
    for (const email of due) {
      if (this.stopping) return;
      // Each send uses the budget up a little: the next one may not fit.
      const stillAllowed = sendableNow(sent, this.budget);
      if (stillAllowed === 'NONE') return;
      if (stillAllowed === 'CRITICAL_ONLY' && !email.critical) continue;

      if (!(await this.repository.claim(email.id))) continue;
      if (isExpired(email, now)) {
        await this.repository.markSkipped(email.id, 'EXPIRED');
        continue;
      }
      if (isSwitchedOff(email)) {
        await this.repository.markSkipped(email.id, 'WITHDRAWN');
        continue;
      }
      if (await this.overRecipientCap(email, now)) {
        await this.repository.markSkipped(email.id, 'RECIPIENT_CAP');
        continue;
      }
      if (await this.send(email, now)) sent += 1;
    }
  }

  // Abuse protection: someone who requests and withdraws over and over must
  // not flood the organizer's inbox. Over the cap the bell still has it.
  private async overRecipientCap(email: DueEmail, now: Date): Promise<boolean> {
    // An administrator's e-mails are all critical; the cap counts users only.
    if (email.critical || email.recipientId === null) return false;
    const sentLastHour = await this.repository.countNonCriticalSentToSince(
      email.recipientId,
      new Date(now.getTime() - HOUR_MS),
    );
    return sentLastHour >= this.config.emailRecipientHourlyLimit;
  }

  // ADR-0061: made when sending, so the outbox needs no column for them.
  private headersOf({
    recipientId,
    notificationType,
  }: DueEmail): Record<string, string> | undefined {
    if (recipientId === null || notificationType === null) return undefined;
    const topic = emailTopicOf(notificationType);
    return topic === null
      ? undefined
      : oneClickUnsubscribeHeaders({ userId: recipientId, topic }, this.config);
  }

  // True when it went.
  private async send(email: DueEmail, now: Date): Promise<boolean> {
    const attempts = email.attempts + 1;
    let messageId: string | null;
    try {
      ({ messageId } = await this.emailService.sendEmail(
        email.to,
        email.subject,
        email.html,
        this.headersOf(email),
      ));
    } catch (error) {
      const message = errorMessageOf(error);
      const retryAt = isPermanentFailure(error)
        ? null
        : nextAttemptAt(attempts, now);
      if (retryAt) {
        this.logger.warn(
          `E-mail ${email.id} failed (attempt ${attempts}/${MAX_ATTEMPTS}), next at ${retryAt.toISOString()}: ${message}`,
        );
        await this.repository.markRetry(email.id, attempts, retryAt, message);
      } else {
        this.logger.error(
          `E-mail ${email.id} failed for good after ${attempts} attempt(s): ${message}`,
        );
        await this.repository.markFailed(email.id, attempts, message);
      }
      return false;
    }
    // Outside the try: the provider has it, so a failed write is not a failed
    // send and must not queue it again. The row stays SENDING; the pass logs
    // the error.
    await this.repository.markSent(email.id, attempts, messageId, now);
    return true;
  }
}
