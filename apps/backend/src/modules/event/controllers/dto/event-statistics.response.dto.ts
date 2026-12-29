import { EventStatistics } from '@/modules/event/domain/event-statistics';
import { ApiProperty } from '@nestjs/swagger';

class DayViewsDto {
  @ApiProperty({
    format: 'date',
    description: 'The calendar day in Europe/Prague',
  })
  day!: string;

  @ApiProperty()
  views!: number;
}

// Numbers only: nothing here says who (visibility matrix).
export class EventStatisticsResponseDto {
  @ApiProperty({
    description:
      'How many times the detail was opened by someone who does not organize the event, until it ended',
  })
  views!: number;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The first day with an open; null while there is none',
  })
  viewsSince!: string | null;

  @ApiProperty({
    type: [DayViewsDto],
    description: 'The last 14 days at most, a day without an open with 0',
  })
  days!: DayViewsDto[];

  @ApiProperty({ description: 'People who asked to join, each once' })
  requested!: number;

  @ApiProperty({
    description: 'People who got a seat, also those who gave it back',
  })
  approved!: number;

  @ApiProperty({ description: 'People whose seat was cancelled' })
  cancelled!: number;

  static fromDomain(statistics: EventStatistics): EventStatisticsResponseDto {
    return {
      views: statistics.views,
      viewsSince: statistics.viewsSince,
      days: statistics.days.map(({ day, views }) => ({ day, views })),
      requested: statistics.requested,
      approved: statistics.approved,
      cancelled: statistics.cancelled,
    };
  }
}
