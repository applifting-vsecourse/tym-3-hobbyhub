import { Config } from '@/shared/config/config.service';
import { ConfigModule } from '@applifting-io/nestjs-decorated-config';
import { Module } from '@nestjs/common';
import { MockPaymentGateway } from './mock-payment-gateway';
import { MockPaymentGatewayController } from './mock-payment-gateway.controller';
import { PaymentGateway } from './payment-gateway';

// #297, ADR-0032: the payment gateway behind `PaymentGateway`. Only the mock
// exists, everywhere including production; a real one replaces `useExisting`
// and the mock's page goes away.
@Module({
  imports: [ConfigModule.forRootAsync(Config, { validate: true })],
  controllers: [MockPaymentGatewayController],
  providers: [
    MockPaymentGateway,
    { provide: PaymentGateway, useExisting: MockPaymentGateway },
  ],
  exports: [PaymentGateway],
})
export class PaymentGatewayModule {}
