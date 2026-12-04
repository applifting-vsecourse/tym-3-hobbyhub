import {
  EventPromotionState,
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
    };
  }
}
