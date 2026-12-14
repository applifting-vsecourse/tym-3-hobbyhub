import {
  NOTIFICATION_KINDS,
  NOTIFICATION_LIST_DEFAULT_LIMIT,
  NOTIFICATION_LIST_MAX_LIMIT,
  NOTIFICATION_TYPES_BY_KIND,
  NotificationKind,
} from '@/modules/notification/domain/notification';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

// The types of each kind, read from the domain so the docs keep up with it.
const KINDS_DESCRIPTION = Object.entries(NOTIFICATION_TYPES_BY_KIND)
  .map(([kind, types]) => `${kind} (${types.join(', ')})`)
  .join(', ');

// A query parameter arrives as a string; only the two words count as a
// boolean, anything else stays as it came and fails `IsBoolean`.
const toBoolean = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListNotificationsQuery {
  @ApiPropertyOptional({
    default: NOTIFICATION_LIST_DEFAULT_LIMIT,
    minimum: 1,
    maximum: NOTIFICATION_LIST_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(NOTIFICATION_LIST_MAX_LIMIT)
  limit: number = NOTIFICATION_LIST_DEFAULT_LIMIT;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;

  @ApiPropertyOptional({
    type: Boolean,
    description:
      'true: only the read ones, false: only the unread ones; both without it',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  read?: boolean;

  @ApiPropertyOptional({
    enum: NOTIFICATION_KINDS,
    description: `Only this kind: ${KINDS_DESCRIPTION}; every kind without it`,
  })
  @IsOptional()
  @IsIn(NOTIFICATION_KINDS)
  kind?: NotificationKind;
}
