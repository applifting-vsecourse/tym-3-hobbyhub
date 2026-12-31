import {
  paymentNumber,
  PaymentPage,
  settledAt,
} from '@/modules/subscription/domain/payment-history';
import {
  Payment,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  PaymentStatus,
  PaymentType,
} from '@/modules/subscription/domain/subscription';
import { ApiProperty } from '@nestjs/swagger';

// ADR-0038: the event a topping over the monthly limit paid for.
export class PaymentEventResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ description: 'When a topping of it ends' })
  startAt!: Date;
}

// ADR-0032: one of the signed-in user's own payments (visibility
// matrix: "Platby za premium, topování a propagaci", only the owner). The gateway's ids stay in the backend.
export class PaymentResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    description: 'What to say when asking about the payment',
    example: 'HH-2026-7K3F9Q',
  })
  number!: string;

  @ApiProperty({ enum: PAYMENT_TYPES })
  type!: PaymentType;

  @ApiProperty({ enum: PAYMENT_STATUSES })
  status!: PaymentStatus;

  @ApiProperty({ description: 'In haléře' })
  amount!: number;

  @ApiProperty({ example: 'CZK' })
  currency!: string;

  @ApiProperty({ type: Date, nullable: true, description: 'Set when paid' })
  periodStart!: Date | null;

  @ApiProperty({ type: Date, nullable: true, description: 'Set when paid' })
  periodEnd!: Date | null;

  @ApiProperty({
    description: 'When the gateway decided it: the money went or was refused',
  })
  decidedAt!: Date;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The last four digits of the card that paid or was refused; null when not known',
    example: '4242',
  })
  cardLast4!: string | null;

  @ApiProperty({
    type: PaymentEventResponseDto,
    nullable: true,
    description: 'The event an EVENT_TOPPING or an EVENT_PROMOTION paid for',
  })
  event!: PaymentEventResponseDto | null;

  static fromDomain(payment: Payment): PaymentResponseDto {
    return {
      id: payment.id,
      number: paymentNumber(payment),
      type: payment.type,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      periodStart: payment.periodStart,
      periodEnd: payment.periodEnd,
      decidedAt: settledAt(payment),
      cardLast4: payment.cardLast4,
      event: payment.event,
    };
  }
}

export class PaymentPageResponseDto {
  @ApiProperty({ type: [PaymentResponseDto] })
  items!: PaymentResponseDto[];

  @ApiProperty({ description: 'All payments that match the filter' })
  total!: number;

  @ApiProperty({
    type: [Number],
    description: 'The years the user paid in, the latest first',
    example: [2027, 2026],
  })
  years!: number[];

  static fromDomain(page: PaymentPage): PaymentPageResponseDto {
    return {
      items: page.items.map((payment) =>
        PaymentResponseDto.fromDomain(payment),
      ),
      total: page.total,
      years: page.years,
    };
  }
}
