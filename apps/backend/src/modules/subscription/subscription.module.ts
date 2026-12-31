import { PrismaModule } from '@/core/prisma/prisma.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Config } from '@/shared/config/config.service';
import { PaymentGatewayModule } from '@/shared/payment-gateway/payment-gateway.module';
import { ConfigModule } from '@applifting-io/nestjs-decorated-config';
import { Module } from '@nestjs/common';
import { SubscriptionsController } from './controllers/subscriptions.controller';
import { SubscriptionRepository } from './repositories/subscription.repository';
import { PaymentReceiptRenderer } from './services/payment-receipt.renderer';
import { PaymentsService } from './services/payments.service';
import { SubscriptionRefundsService } from './services/subscription-refunds.service';
import { SubscriptionRenewalsService } from './services/subscription-renewals.service';
import { SubscriptionsService } from './services/subscriptions.service';

// ADR-0032: selling HobbyHub Premium. Whether someone has it is asked
// of `PremiumStatus` (shared/premium), not of this module.
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    PaymentGatewayModule,
    // ADR-0042: the owner hears of their premium.
    NotificationModule,
    ConfigModule.forRootAsync(Config, { validate: true }),
  ],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
    PaymentsService,
    PaymentReceiptRenderer,
    SubscriptionRenewalsService,
    SubscriptionRefundsService,
    SubscriptionRepository,
  ],
  // ADR-0038: a topping paid for an event that can no longer be topped
  // is returned the same way, and only an open account may pay for one.
  exports: [SubscriptionRefundsService, SubscriptionsService],
})
export class SubscriptionModule {}
