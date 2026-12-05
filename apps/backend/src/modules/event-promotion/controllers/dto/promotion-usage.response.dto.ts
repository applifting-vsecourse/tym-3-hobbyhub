import {
  PromotionUsage,
  UsedPromotion,
} from '@/modules/event-promotion/domain/event-promotion';
import { ApiProperty } from '@nestjs/swagger';
import { PromotionRecipientsDto } from './event-promotion.response.dto';

class UsedPromotionDto {
  @ApiProperty()
  eventId!: string;

  @ApiProperty()
  eventTitle!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  promotedAt!: Date;

  @ApiProperty({ type: PromotionRecipientsDto })
  recipients!: PromotionRecipientsDto;

  static fromDomain(promotion: UsedPromotion): UsedPromotionDto {
    return {
      eventId: promotion.eventId,
      eventTitle: promotion.eventTitle,
      promotedAt: promotion.promotedAt,
      recipients: {
        size: promotion.recipients.size,
        count: promotion.recipients.count,
      },
    };
  }
}

// #300, ADR-0034: the signed-in user's own promotions; nobody else's, and
// nothing about the people they reached but how many (visibility matrix).
export class PromotionUsageResponseDto {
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

  @ApiProperty({
    type: [UsedPromotionDto],
    description: 'What was promoted in the paid month, the newest first',
  })
  promotions!: UsedPromotionDto[];

  static fromDomain(usage: PromotionUsage): PromotionUsageResponseDto {
    return {
      limit: usage.limit,
      remaining: usage.remaining,
      periodEndsAt: usage.periodEndsAt,
      promotions: usage.promotions.map((promotion) =>
        UsedPromotionDto.fromDomain(promotion),
      ),
    };
  }
}
