import { PromotionAllowance } from '@/modules/event/domain/event-promotion';
import { PromotionOverview } from '@/modules/event/services/event-promotions.service';
import { ApiProperty } from '@nestjs/swagger';
import { EventListItemResponseDto } from './event-list-item.response.dto';

// #298, ADR-0034: the promotions of the signed-in user's paid premium month.
export class PromotionAllowanceResponseDto {
  @ApiProperty({ example: 3, description: 'Promotions one month gives' })
  limit!: number;

  @ApiProperty({ example: 1 })
  used!: number;

  @ApiProperty({ example: 2 })
  remaining!: number;

  @ApiProperty({
    description: 'When the month ends and the count starts again',
  })
  renewsAt!: Date;

  static fromDomain(
    allowance: PromotionAllowance,
  ): PromotionAllowanceResponseDto {
    return {
      limit: allowance.limit,
      used: allowance.used,
      remaining: allowance.remaining,
      renewsAt: allowance.renewsAt,
    };
  }
}

export class PromotionOverviewResponseDto {
  @ApiProperty({
    type: PromotionAllowanceResponseDto,
    nullable: true,
    description: 'Null without premium',
  })
  allowance!: PromotionAllowanceResponseDto | null;

  @ApiProperty({
    type: [EventListItemResponseDto],
    description: 'The events I top now, soonest first',
  })
  events!: EventListItemResponseDto[];

  static fromDomain(overview: PromotionOverview): PromotionOverviewResponseDto {
    return {
      allowance:
        overview.allowance &&
        PromotionAllowanceResponseDto.fromDomain(overview.allowance),
      events: overview.events.map((event) =>
        EventListItemResponseDto.fromDomain(event),
      ),
    };
  }
}
