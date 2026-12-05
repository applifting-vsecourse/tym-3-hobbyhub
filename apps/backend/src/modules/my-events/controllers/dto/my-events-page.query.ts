import { EventFilterQuery } from '@/modules/event/controllers/dto/event-filter.query';
import {
  MY_EVENTS_DEFAULT_LIMIT,
  MY_EVENTS_MAX_LIMIT,
} from '@/modules/my-events/domain/my-events';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

// A page of one of the two lists, narrowed by the same filter as the public
// event list (#177).
export class MyEventsPageQuery extends EventFilterQuery {
  @ApiPropertyOptional({
    default: MY_EVENTS_DEFAULT_LIMIT,
    minimum: 1,
    maximum: MY_EVENTS_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MY_EVENTS_MAX_LIMIT)
  limit: number = MY_EVENTS_DEFAULT_LIMIT;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}

// #301: "Pořádám" can be narrowed to the private events.
export class MyHostedEventsQuery extends MyEventsPageQuery {
  @ApiPropertyOptional({ description: 'Only the private events (#301)' })
  // "true" and "1" switch it on, "false" and "0" off; anything else is refused.
  @Transform(({ value }: { value: unknown }) => {
    const text = String(value).toLowerCase();
    if (text === 'true' || text === '1') return true;
    if (text === 'false' || text === '0') return false;
    return value;
  })
  @IsOptional()
  @IsBoolean()
  onlyPrivate?: boolean;
}
