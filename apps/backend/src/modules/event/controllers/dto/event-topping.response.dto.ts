import { ToppingAllowance } from '@/modules/event/domain/event-topping';
import { ToppingOverview } from '@/modules/event/services/event-toppings.service';
import { ApiProperty } from '@nestjs/swagger';
import { EventListItemResponseDto } from './event-list-item.response.dto';

// #298, ADR-0037: the toppings of the signed-in user's paid premium month.
export class ToppingAllowanceResponseDto {
  @ApiProperty({ example: 3, description: 'Toppings one month gives' })
  limit!: number;

  @ApiProperty({ example: 1 })
  used!: number;

  @ApiProperty({ example: 2 })
  remaining!: number;

  @ApiProperty({
    description: 'When the month ends and the count starts again',
  })
  renewsAt!: Date;

  static fromDomain(allowance: ToppingAllowance): ToppingAllowanceResponseDto {
    return {
      limit: allowance.limit,
      used: allowance.used,
      remaining: allowance.remaining,
      renewsAt: allowance.renewsAt,
    };
  }
}

export class ToppingOverviewResponseDto {
  @ApiProperty({
    type: ToppingAllowanceResponseDto,
    nullable: true,
    description: 'Null without premium',
  })
  allowance!: ToppingAllowanceResponseDto | null;

  @ApiProperty({
    type: [EventListItemResponseDto],
    description: 'The events I top now, soonest first',
  })
  events!: EventListItemResponseDto[];

  static fromDomain(overview: ToppingOverview): ToppingOverviewResponseDto {
    return {
      allowance:
        overview.allowance &&
        ToppingAllowanceResponseDto.fromDomain(overview.allowance),
      events: overview.events.map((event) =>
        EventListItemResponseDto.fromDomain(event),
      ),
    };
  }
}
