import {
  MY_EVENT_ROLES,
  MY_EVENTS_DEFAULT_LIMIT,
  MY_EVENTS_MAX_LIMIT,
  MyEventRole,
} from '@/modules/my-events/domain/my-events';
import { EventFilterQuery } from '@/shared/dto/event-filter.query';
import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class MyEventsPageQuery {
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

// Only the history is long enough to search and filter, the same way as the
// public event list.
export class MyHistoryQuery extends IntersectionType(
  MyEventsPageQuery,
  EventFilterQuery,
) {
  @ApiPropertyOptional({
    enum: MY_EVENT_ROLES,
    description:
      'Only what the user organized, or only what they signed up for',
  })
  @IsOptional()
  @IsIn(MY_EVENT_ROLES)
  role?: MyEventRole;

  @ApiPropertyOptional({ description: 'Only own private events' })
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
