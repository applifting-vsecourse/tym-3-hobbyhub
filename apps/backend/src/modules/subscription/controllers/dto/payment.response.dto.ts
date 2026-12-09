import {
  Payment,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  PaymentStatus,
  PaymentType,
} from '@/modules/subscription/domain/subscription';
import { ApiProperty } from '@nestjs/swagger';

// #299, ADR-0038: the event a topping over the monthly limit paid for.
export class PaymentEventResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;
}

// #297, ADR-0032: one of the signed-in user's own payments (visibility
// matrix: "Platby za premium, topování a propagaci", only the owner). The gateway's ids stay in the backend.
export class PaymentResponseDto {
  @ApiProperty()
  id!: string;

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

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({
    type: PaymentEventResponseDto,
    nullable: true,
    description: 'The event an EVENT_TOPPING or an EVENT_PROMOTION paid for',
  })
  event!: PaymentEventResponseDto | null;

  static fromDomain(payment: Payment): PaymentResponseDto {
    return {
      id: payment.id,
      type: payment.type,
      status: payment.status,
      amount: payment.amount,
      currency: payment.currency,
      periodStart: payment.periodStart,
      periodEnd: payment.periodEnd,
      createdAt: payment.createdAt,
      event: payment.event,
    };
  }
}
