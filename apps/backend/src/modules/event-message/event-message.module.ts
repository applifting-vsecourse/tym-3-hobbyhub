import { PrismaModule } from '@/core/prisma/prisma.module';
import { EventModule } from '@/modules/event/event.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { EventMessagesController } from './controllers/event-messages.controller';
import { NoticeboardController } from './controllers/noticeboard.controller';
import { EventMessageRepository } from './repositories/event-message.repository';
import { NoticeboardRepository } from './repositories/noticeboard.repository';
import { EventMessagesService } from './services/event-messages.service';
import { NoticeboardService } from './services/noticeboard.service';

// ADR-0040: messages from the organizers to the participants of an
// event. It hands the recipients to the notification module, which turns them
// into the bell and the e-mails; nothing depends on this module.
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    UserBlockVisibilityModule,
    EventModule,
    NotificationModule,
  ],
  controllers: [EventMessagesController, NoticeboardController],
  providers: [
    EventMessagesService,
    EventMessageRepository,
    NoticeboardService,
    NoticeboardRepository,
  ],
})
export class EventMessageModule {}
