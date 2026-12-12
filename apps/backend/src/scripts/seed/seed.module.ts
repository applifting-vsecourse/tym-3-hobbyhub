import { ConsoleMailerAdapterFactory } from '@/core/email/adapters/console-mailer/console-mailer.adapter.factory';
import { EmailModule } from '@/core/email/email.module';
import { EmailService } from '@/core/email/interfaces/email-service.interface';
import { EMAIL_OUTBOX } from '@/core/email/outbox/email-outbox.interface';
import { ImmediateEmailOutbox } from '@/core/email/outbox/immediate-email-outbox';
import { PrismaService } from '@/core/prisma/prisma.service';
import { LegalDocumentRepository } from '@/modules/legal-document/repositories/legal-document.repository';
import { LegalDocumentsService } from '@/modules/legal-document/services/legal-documents.service';
import { adminAuthProvider } from '@/shared/admin-auth/providers/admin-auth.provider';
import { betterAuthProvider } from '@/shared/auth/providers/better-auth.provider';
import { Config } from '@/shared/config/config.service';
import { ConfigModule } from '@applifting-io/nestjs-decorated-config';
import { Module } from '@nestjs/common';
import { SeedService } from './seed.service';

@Module({
  imports: [
    ConfigModule.forRootAsync(Config, { validate: true }),
    EmailModule.forRootAsync({
      useFactory: async () => {
        return ConsoleMailerAdapterFactory.create();
      },
      inject: [Config],
    }),
  ],
  providers: [
    Config,
    PrismaService,
    // The seed's sign-ups print their e-mails right away instead of queuing
    // them for the running backend to send to @example.com (ADR-0018).
    {
      provide: EMAIL_OUTBOX,
      useFactory: (emailService: EmailService): ImmediateEmailOutbox =>
        new ImmediateEmailOutbox(emailService),
      inject: ['EmailService'],
    },
    // The sign-up records the versions of the legal documents (ADR-0047).
    LegalDocumentRepository,
    LegalDocumentsService,
    betterAuthProvider,
    adminAuthProvider,
    SeedService,
  ],
})
export class SeedModule {}
