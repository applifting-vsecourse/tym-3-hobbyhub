import { LandingCity } from '@/modules/event/domain/event';
import {
  Landing,
  LandingDay,
  LandingEvent,
  LandingPlace,
  LandingRow,
  LandingWeek,
} from '@/modules/landing/domain/landing';
import { EventListItemResponseDto } from '@/shared/dto/event-list-item.response.dto';
import { ApiProperty } from '@nestjs/swagger';

const STATUS_PROPERTY = {
  enum: ['ok', 'error'],
  description: 'error: this part could not be loaded; the others are fine',
};

export class LandingEventResponseDto extends EventListItemResponseDto {
  @ApiProperty({
    enum: ['JOINED', 'PENDING'],
    nullable: true,
    description:
      'The viewer holds a seat, or asked for one; null for a visitor or neither',
  })
  viewerState!: LandingEvent['viewerState'];

  static fromLanding(event: LandingEvent): LandingEventResponseDto {
    return {
      ...EventListItemResponseDto.fromDomain(event),
      viewerState: event.viewerState,
    };
  }
}

export class LandingDayResponseDto {
  @ApiProperty({ example: '2026-12-17', description: 'The day in Prague' })
  date!: string;

  @ApiProperty({
    description: "All the day's events with a free seat, not just the named",
  })
  eventCount!: number;

  @ApiProperty({
    type: [LandingEventResponseDto],
    description: 'The first few of them',
  })
  events!: LandingEventResponseDto[];

  static fromDomain(day: LandingDay): LandingDayResponseDto {
    return {
      date: day.date,
      eventCount: day.eventCount,
      events: day.events.map(LandingEventResponseDto.fromLanding),
    };
  }
}

export class LandingWeekResponseDto {
  @ApiProperty(STATUS_PROPERTY)
  status!: LandingWeek['status'];

  @ApiProperty({
    type: [LandingDayResponseDto],
    description: 'Today and the six days after it, a day without events too',
  })
  days!: LandingDayResponseDto[];

  static fromDomain(week: LandingWeek): LandingWeekResponseDto {
    return {
      status: week.status,
      days: week.days.map(LandingDayResponseDto.fromDomain),
    };
  }
}

export class LandingRowResponseDto {
  @ApiProperty(STATUS_PROPERTY)
  status!: LandingRow['status'];

  @ApiProperty({ type: [LandingEventResponseDto] })
  events!: LandingEventResponseDto[];

  static fromDomain(row: LandingRow): LandingRowResponseDto {
    return {
      status: row.status,
      events: row.events.map(LandingEventResponseDto.fromLanding),
    };
  }
}

export class LandingPlaceResponseDto {
  @ApiProperty({
    enum: ['radius', 'city'],
    description:
      'radius: around the home within the travel radius; city: in the city below',
  })
  mode!: LandingPlace['mode'];

  @ApiProperty({ type: Number, nullable: true })
  radiusKm!: number | null;

  @ApiProperty({
    description: 'The picked city, or the home city with a radius',
  })
  city!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      "The viewer's own home with a radius, for the link to the event list; null by city",
  })
  latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  longitude!: number | null;

  static fromDomain(place: LandingPlace): LandingPlaceResponseDto {
    return place.mode === 'radius'
      ? {
          mode: 'radius',
          radiusKm: place.radiusKm,
          city: place.city,
          latitude: place.latitude,
          longitude: place.longitude,
        }
      : {
          mode: 'city',
          radiusKm: null,
          city: place.city,
          latitude: null,
          longitude: null,
        };
  }
}

export class LandingNearResponseDto extends LandingRowResponseDto {
  @ApiProperty({ type: LandingPlaceResponseDto })
  place!: LandingPlaceResponseDto;
}

export class LandingCityResponseDto {
  @ApiProperty({ example: 'Praha' })
  city!: string;

  @ApiProperty({ description: 'Upcoming events with a free seat there' })
  eventCount!: number;

  static fromDomain(city: LandingCity): LandingCityResponseDto {
    return { city: city.city, eventCount: city.eventCount };
  }
}

export class LandingResponseDto {
  @ApiProperty({ type: LandingWeekResponseDto })
  week!: LandingWeekResponseDto;

  @ApiProperty({
    type: LandingRowResponseDto,
    description: '"Top akce": the fullest, with the best rated organizers',
  })
  top!: LandingRowResponseDto;

  @ApiProperty({
    type: LandingNearResponseDto,
    nullable: true,
    description: '"Ve tvém okolí"; null when there is no city to look in',
  })
  near!: LandingNearResponseDto | null;

  @ApiProperty({
    type: [LandingCityResponseDto],
    description:
      'The cities to pick for "Ve tvém okolí" when it goes by city; empty otherwise',
  })
  cities!: LandingCityResponseDto[];

  static fromDomain(landing: Landing): LandingResponseDto {
    return {
      week: LandingWeekResponseDto.fromDomain(landing.week),
      top: LandingRowResponseDto.fromDomain(landing.top),
      near: landing.near && {
        ...LandingRowResponseDto.fromDomain(landing.near),
        place: LandingPlaceResponseDto.fromDomain(landing.near.place),
      },
      cities: landing.cities.map(LandingCityResponseDto.fromDomain),
    };
  }
}
