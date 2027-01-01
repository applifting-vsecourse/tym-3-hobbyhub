import { PrismaModule } from '@/core/prisma/prisma.module';
import { ActivityModule } from '@/modules/activity/activity.module';
import { CancellationReasonModule } from '@/modules/cancellation-reason/cancellation-reason.module';
import { FriendshipModule } from '@/modules/friendship/friendship.module';
import { GroupModule } from '@/modules/group/group.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { SubscriptionModule } from '@/modules/subscription/subscription.module';
import { AdminAuthModule } from '@/shared/admin-auth/admin-auth.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Config } from '@/shared/config/config.service';
import { PaymentGatewayModule } from '@/shared/payment-gateway/payment-gateway.module';
import { PremiumModule } from '@/shared/premium/premium.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { ConfigModule } from '@applifting-io/nestjs-decorated-config';
import { Module } from '@nestjs/common';
import { AdminEventsController } from './controllers/admin-events.controller';
import { AdminUserEventsController } from './controllers/admin-user-events.controller';
import { EventStatisticsController } from './controllers/event-statistics.controller';
import { EventsController } from './controllers/events.controller';
import { FriendEventsController } from './controllers/friend-events.controller';
import { GroupEventsController } from './controllers/group-events.controller';
import { ToppingsController } from './controllers/toppings.controller';
import { EventAdministrationRepository } from './repositories/event-administration.repository';
import { EventDetailRepository } from './repositories/event-detail.repository';
import { EventLandingRepository } from './repositories/event-landing.repository';
import { EventListRepository } from './repositories/event-list.repository';
import { EventReminderRepository } from './repositories/event-reminder.repository';
import { EventStatisticsRepository } from './repositories/event-statistics.repository';
import { EventToppingRepository } from './repositories/event-topping.repository';
import { EventRepository } from './repositories/event.repository';
import { FreeSpotNoticeRepository } from './repositories/free-spot-notice.repository';
import { FriendEventsRepository } from './repositories/friend-events.repository';
import { EventRemindersService } from './services/event-reminders.service';
import { EventStatisticsService } from './services/event-statistics.service';
import { EventToppingsService } from './services/event-toppings.service';
import { EventsService } from './services/events.service';
import { FreeSpotNoticesService } from './services/free-spot-notices.service';
import { FriendEventsService } from './services/friend-events.service';

@Module({
  imports: [
    UserBlockVisibilityModule,
    AuthModule,
    AdminAuthModule,
    PrismaModule,
    ActivityModule,
    CancellationReasonModule,
    NotificationModule,
    // Who is in the group that runs a group-only event.
    GroupModule,
    // Which friends let friends see their events.
    FriendshipModule,
    // Who may create a private event; topping is part of premium too.
    PremiumModule,
    // ADR-0038: a topping over the monthly limit is paid at the gateway
    // and refunded like a payment for premium.
    PaymentGatewayModule,
    SubscriptionModule,
    ConfigModule.forRootAsync(Config, { validate: true }),
  ],
  controllers: [
    EventsController,
    EventStatisticsController,
    GroupEventsController,
    AdminEventsController,
    AdminUserEventsController,
    FriendEventsController,
    ToppingsController,
  ],
  providers: [
    EventsService,
    EventRepository,
    EventDetailRepository,
    EventListRepository,
    EventLandingRepository,
    EventAdministrationRepository,
    // ADR-0021: reminders before the start, sent by a poller.
    EventRemindersService,
    EventReminderRepository,
    // The head start of premium on a freed seat, ended by a poller.
    FreeSpotNoticesService,
    FreeSpotNoticeRepository,
    // How much interest an event drew; numbers only.
    EventStatisticsService,
    EventStatisticsRepository,
    // Events seen through friends.
    FriendEventsService,
    FriendEventsRepository,
    // ADR-0037: topping an event.
    EventToppingsService,
    EventToppingRepository,
  ],
  exports: [EventsService, FriendEventsService],
})
export class EventModule {}
