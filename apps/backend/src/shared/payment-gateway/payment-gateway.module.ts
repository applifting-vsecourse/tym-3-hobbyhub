import { Config } from '@/shared/config/config.service';
import { ConfigModule } from '@applifting-io/nestjs-decorated-config';
import { Module } from '@nestjs/common';
import * as Stripe from 'stripe';
import { MockPaymentGateway } from './mock-payment-gateway';
import { MockPaymentGatewayController } from './mock-payment-gateway.controller';
import { PaymentGateway } from './payment-gateway';
import { StripePaymentGateway } from './stripe-payment-gateway';

// #297, ADR-0032, ADR-0045: the payment gateway behind `PaymentGateway`.
// Stripe Checkout in test mode when STRIPE_SECRET_KEY is set, the mock gateway
// otherwise (tests, CI, a machine without a key). The mock's page stays
// mounted either way; with Stripe it has no checkout to show, since only the
// mock signs one.
@Module({
  imports: [ConfigModule.forRootAsync(Config, { validate: true })],
  controllers: [MockPaymentGatewayController],
  providers: [
    MockPaymentGateway,
    {
      provide: PaymentGateway,
      inject: [Config, MockPaymentGateway],
      useFactory: (config: Config, mock: MockPaymentGateway): PaymentGateway =>
        config.stripeSecretKey
          ? new StripePaymentGateway(new Stripe(config.stripeSecretKey))
          : mock,
    },
  ],
  exports: [PaymentGateway],
})
export class PaymentGatewayModule {}
