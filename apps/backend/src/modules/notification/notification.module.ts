import { PrismaModule } from '@/core/prisma/prisma.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { NotificationSettingsController } from './controllers/notification-settings.controller';
import { NotificationsController } from './controllers/notifications.controller';
import { UnsubscribeController } from './controllers/unsubscribe.controller';
import { NotificationSettingsRepository } from './repositories/notification-settings.repository';
import { NotificationRepository } from './repositories/notification.repository';
import { NotificationEmailsService } from './services/notification-emails.service';
import { NotificationSettingsService } from './services/notification-settings.service';
import { NotificationsService } from './services/notifications.service';

// Imports no other feature module (ADR-0015): the modules where things happen
// import this one and hand the facts over, so no dependency runs in a circle.
@Module({
  imports: [UserBlockVisibilityModule, AuthModule, PrismaModule],
  controllers: [
    NotificationsController,
    NotificationSettingsController,
    UnsubscribeController,
  ],
  // The outbox comes from the global MailModule (ADR-0018).
  providers: [
    NotificationsService,
    NotificationEmailsService,
    NotificationSettingsService,
    NotificationRepository,
    NotificationSettingsRepository,
  ],
  exports: [NotificationsService],
})
export class NotificationModule {}
