import { PrismaModule } from '@/core/prisma/prisma.module';
import { EventModule } from '@/modules/event/event.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { PremiumModule } from '@/shared/premium/premium.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { EventPromotionsController } from './controllers/event-promotions.controller';
import { MyEventPromotionsController } from './controllers/my-event-promotions.controller';
import { EventPromotionRepository } from './repositories/event-promotion.repository';
import { EventPromotionsService } from './services/event-promotions.service';

// #300, ADR-0034: paid promotion of an event, a premium feature. The event
// module takes the waiting invitations back itself through notifications, so
// it does not depend on this one.
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    PremiumModule,
    UserBlockVisibilityModule,
    EventModule,
    NotificationModule,
  ],
  controllers: [EventPromotionsController, MyEventPromotionsController],
  providers: [EventPromotionsService, EventPromotionRepository],
})
export class EventPromotionModule {}
