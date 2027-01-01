import { ResendConfig } from '@/core/email/adapters/resend/interfaces/resend-config.interface';
import {
  EmailService,
  SentEmail,
} from '@/core/email/interfaces/email-service.interface';
import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

@Injectable()
export class ResendAdapter implements EmailService {
  private readonly logger = new Logger(ResendAdapter.name);
  private readonly client: Resend;

  constructor(private readonly config: ResendConfig) {
    this.client = new Resend(config.apiKey);
  }

  async sendEmail(
    to: string,
    subject: string,
    html: string,
    headers?: Record<string, string>,
  ): Promise<SentEmail> {
    const { data, error } = await this.client.emails.send({
      from: this.config.from,
      to,
      subject,
      html,
      ...(headers ? { headers } : {}),
    });

    if (error) {
      this.logger.error(`Resend delivery failed: ${error.message}`, error);
      // The HTTP status goes along, so the outbox can tell a refused message
      // from a temporary failure (isPermanentFailure).
      throw Object.assign(
        new Error(`Resend delivery failed: ${error.message}`),
        { statusCode: error.statusCode },
      );
    }
    return { messageId: data?.id ?? null };
  }
}
