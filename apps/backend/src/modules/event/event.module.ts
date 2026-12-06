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
import { EventsController } from './controllers/events.controller';
import { FriendEventsController } from './controllers/friend-events.controller';
import { GroupEventsController } from './controllers/group-events.controller';
import { ToppingsController } from './controllers/toppings.controller';
import { EventReminderRepository } from './repositories/event-reminder.repository';
import { EventRepository } from './repositories/event.repository';
import { EventRemindersService } from './services/event-reminders.service';
import { EventToppingsService } from './services/event-toppings.service';
import { EventsService } from './services/events.service';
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
    // F-07.2: who is in the group that runs a group-only event.
    GroupModule,
    // #226: which friends let friends see their events.
    FriendshipModule,
    // #301: who may create a private event; #298: topping is part of premium.
    PremiumModule,
    // #299, ADR-0038: a topping over the monthly limit is paid at the gateway
    // and refunded like a payment for premium.
    PaymentGatewayModule,
    SubscriptionModule,
    ConfigModule.forRootAsync(Config, { validate: true }),
  ],
  controllers: [
    EventsController,
    GroupEventsController,
    AdminEventsController,
    AdminUserEventsController,
    FriendEventsController,
    ToppingsController,
  ],
  providers: [
    EventsService,
    EventRepository,
    // #233, ADR-0021: reminders before the start, sent by a poller.
    EventRemindersService,
    EventReminderRepository,
    // #226: events seen through friends.
    FriendEventsService,
    // #298, ADR-0037: topping an event.
    EventToppingsService,
  ],
  exports: [EventsService, FriendEventsService],
})
export class EventModule {}
