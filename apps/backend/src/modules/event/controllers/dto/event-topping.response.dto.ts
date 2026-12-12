import {
  ToppedEvent,
  ToppingAllowance,
} from '@/modules/event/domain/event-topping';
import { ToppingOverview } from '@/modules/event/services/event-toppings.service';
import { EventListItemResponseDto } from '@/shared/dto/event-list-item.response.dto';
import { ApiProperty } from '@nestjs/swagger';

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

// #299, ADR-0038: an event I top now, and whether I paid for the topping.
export class ToppedEventResponseDto extends EventListItemResponseDto {
  @ApiProperty({
    description: 'Paid for over the monthly limit, not one the month included',
  })
  isPaidTopping!: boolean;

  static fromTopped(event: ToppedEvent): ToppedEventResponseDto {
    return {
      ...EventListItemResponseDto.fromDomain(event),
      isPaidTopping: event.isPaidTopping,
    };
  }
}

// #299, ADR-0038: what one more topping costs once the month's are spent.
export class ToppingPriceResponseDto {
  @ApiProperty({ example: 2900, description: 'In haléře' })
  amount!: number;

  @ApiProperty({ example: 'CZK' })
  currency!: string;
}

export class ToppingOverviewResponseDto {
  @ApiProperty({
    type: ToppingAllowanceResponseDto,
    nullable: true,
    description: 'Null without premium',
  })
  allowance!: ToppingAllowanceResponseDto | null;

  @ApiProperty({
    type: [ToppedEventResponseDto],
    description: 'The events I top now, soonest first',
  })
  events!: ToppedEventResponseDto[];

  @ApiProperty({ type: ToppingPriceResponseDto })
  price!: ToppingPriceResponseDto;

  static fromDomain(overview: ToppingOverview): ToppingOverviewResponseDto {
    return {
      allowance:
        overview.allowance &&
        ToppingAllowanceResponseDto.fromDomain(overview.allowance),
      events: overview.events.map((event) =>
        ToppedEventResponseDto.fromTopped(event),
      ),
      price: overview.price,
    };
  }
}
