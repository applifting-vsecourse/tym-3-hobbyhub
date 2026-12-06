import {
  EventPromotionState,
  PAID_PROMOTION_VIOLATIONS,
  PaidPromotionViolation,
  PROMOTION_MIN_SHOWN_COUNT,
  PROMOTION_VIOLATIONS,
  PromotionViolation,
  ShownRecipientCount,
} from '@/modules/event-promotion/domain/event-promotion';
import { ApiProperty } from '@nestjs/swagger';

export class PromotionRecipientsDto {
  @ApiProperty({
    enum: ['NONE', 'FEW', 'COUNTED'],
    description: `NONE: nobody; FEW: someone, but fewer than ${PROMOTION_MIN_SHOWN_COUNT}; COUNTED: see count`,
  })
  size!: ShownRecipientCount['size'];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `Null below ${PROMOTION_MIN_SHOWN_COUNT}, so a small number gives nobody away`,
  })
  count!: number | null;
}

export class PriceDto {
  @ApiProperty({ description: 'In the smallest unit (haléře)', example: 2900 })
  amount!: number;

  @ApiProperty({ example: 'CZK' })
  currency!: string;
}

// #334, ADR-0038: one more promotion for a price, once the month's are used.
export class PaidPromotionOfferDto {
  @ApiProperty({ type: PriceDto })
  price!: PriceDto;

  @ApiProperty({ description: 'Promotions over the limit per paid month' })
  limit!: number;

  @ApiProperty({ description: 'Promotions over the limit left to buy' })
  remaining!: number;

  @ApiProperty({
    enum: PAID_PROMOTION_VIOLATIONS,
    isArray: true,
    description: 'Why one cannot be bought now; empty when it can',
  })
  violations!: PaidPromotionViolation[];
}

// #300, ADR-0034: the main organizer's own view. Numbers only: never who the
// people are, where they live or what they like (visibility matrix).
export class EventPromotionStateResponseDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When the event was promoted; null until then',
  })
  promotedAt!: Date | null;

  @ApiProperty({
    type: PromotionRecipientsDto,
    description:
      'Whom the promotion reached; before it, whom it would reach now',
  })
  recipients!: PromotionRecipientsDto;

  @ApiProperty({
    enum: PROMOTION_VIOLATIONS,
    isArray: true,
    description: 'Why the event cannot be promoted now; empty when it can',
  })
  violations!: PromotionViolation[];

  @ApiProperty({ description: 'Promotions per paid month' })
  limit!: number;

  @ApiProperty({ description: 'Promotions left in the paid month' })
  remaining!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'The end of the paid month; the next one renews the limit',
  })
  periodEndsAt!: Date;

  @ApiProperty({ type: PaidPromotionOfferDto })
  paid!: PaidPromotionOfferDto;

  static fromDomain(
    state: EventPromotionState,
  ): EventPromotionStateResponseDto {
    return {
      promotedAt: state.promotedAt,
      recipients: {
        size: state.recipients.size,
        count: state.recipients.count,
      },
      violations: state.violations,
      limit: state.limit,
      remaining: state.remaining,
      periodEndsAt: state.periodEndsAt,
      paid: {
        price: {
          amount: state.paid.price.amount,
          currency: state.paid.price.currency,
        },
        limit: state.paid.limit,
        remaining: state.paid.remaining,
        violations: state.paid.violations,
      },
    };
  }
}
