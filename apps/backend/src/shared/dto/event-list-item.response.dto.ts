import {
  EventDetail,
  EventDetailWithFriends,
  EventFriend,
  EventListItem,
  EventListPage,
  ParticipantStats,
  STATS_ACCESS,
  StatsAccess,
  VENUE_TYPES,
} from '@/modules/event/domain/event';
import { ActivityResponseDto } from '@/shared/dto/activity.response.dto';
import { EventLocationResponseDto } from '@/shared/dto/event.response.dto';
import { RatingScoreResponseDto } from '@/shared/dto/rating.response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class EventGroupResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;
}

export class EventListItemResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  imageUrl!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  startAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endAt!: Date;

  @ApiProperty({ enum: VENUE_TYPES })
  venueType!: EventListItem['venueType'];

  @ApiProperty({
    description:
      'Whether the organizer made the exact address public; otherwise the place is not named and has no position',
  })
  isAddressPublic!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Only for a public address; a hidden one is not named',
  })
  placeName!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Praha 8' })
  district!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Praha' })
  city!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Pokročilí' })
  level!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Exact for a public address; for a hidden one the middle of a grid cell (see approximateRadiusM). Null without coordinates',
  })
  latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  longitude!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 800,
    description:
      'Radius in metres of the area holding the place when latitude and longitude are only approximate (hidden address); null when they are exact or missing',
  })
  approximateRadiusM!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Km from the visitor (lat and lng sent); otherwise null',
  })
  distanceKm!: number | null;

  @ApiProperty({ type: ActivityResponseDto })
  activity!: ActivityResponseDto;

  @ApiProperty({ description: 'People needed for the event to happen' })
  minParticipants!: number;

  @ApiProperty()
  maxParticipants!: number;

  @ApiProperty({
    description: 'Approved participants plus people brought by the organizer',
  })
  takenCount!: number;

  @ApiProperty()
  organizerName!: string;

  @ApiPropertyOptional({
    description:
      'Whether the main organizer has premium, for the badge by their name. Only for a signed-in viewer; absent for a visitor',
  })
  isOrganizerPremium?: boolean;

  @ApiProperty({
    type: EventGroupResponseDto,
    nullable: true,
    description: 'The public group that organizes the event, if any',
  })
  group!: EventGroupResponseDto | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Contribution per seat in CZK, information only',
  })
  contributionAmount!: number | null;

  @ApiProperty({
    description:
      'The organizer paid to have the event sent to people; every page that shows it says so',
  })
  isPromoted!: boolean;

  @ApiProperty({
    description:
      'Topped by its organizer and not started yet, so first in the lists; marked as paid promotion',
  })
  isTopped!: boolean;

  static fromDomain(event: EventListItem): EventListItemResponseDto {
    return {
      id: event.id,
      title: event.title,
      imageUrl: event.imageUrl,
      startAt: event.startAt,
      endAt: event.endAt,
      venueType: event.venueType,
      isAddressPublic: event.isAddressPublic,
      placeName: event.placeName,
      district: event.district,
      city: event.city,
      level: event.level,
      latitude: event.latitude,
      longitude: event.longitude,
      approximateRadiusM: event.approximateRadiusM,
      distanceKm: event.distanceKm,
      activity: ActivityResponseDto.fromDomain(event.activity),
      minParticipants: event.minParticipants,
      maxParticipants: event.maxParticipants,
      takenCount: event.takenCount,
      organizerName: event.organizerName,
      ...(event.isOrganizerPremium !== undefined && {
        isOrganizerPremium: event.isOrganizerPremium,
      }),
      group: event.group,
      contributionAmount: event.contributionAmount,
      isPromoted: event.isPromoted,
      isTopped: event.isTopped,
    };
  }
}

export class EventListResponseDto {
  @ApiProperty({ type: [EventListItemResponseDto] })
  items!: EventListItemResponseDto[];

  @ApiProperty({
    description: 'All upcoming public events, not just this page',
  })
  total!: number;

  @ApiPropertyOptional({
    description:
      'Only with a radius filter: events that fit every other filter but have no position, so they are left out',
  })
  withoutLocationCount?: number;

  static fromDomain(page: EventListPage): EventListResponseDto {
    return {
      items: page.items.map(EventListItemResponseDto.fromDomain),
      total: page.total,
      withoutLocationCount: page.withoutLocationCount,
    };
  }
}

export class SimilarEventsResponseDto {
  @ApiProperty({ type: [EventListItemResponseDto] })
  items!: EventListItemResponseDto[];

  static fromDomain(items: EventListItem[]): SimilarEventsResponseDto {
    return { items: items.map(EventListItemResponseDto.fromDomain) };
  }
}

class GenderSplitDto {
  @ApiProperty()
  male!: number;

  @ApiProperty()
  female!: number;

  @ApiProperty({
    description: 'Taken seats the figures do not rest on: total minus included',
  })
  unknown!: number;
}

export class ParticipantStatsResponseDto {
  @ApiProperty({
    description:
      'People the figures rest on (ADR-0039): those outside the app the organizer described, and the registered participants with a year of birth and a gender once there are at least three of them',
  })
  included!: number;

  @ApiProperty({
    description: 'All taken seats, including people outside the app',
  })
  total!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Median age of the registered participants once there are at least three with a year of birth and a gender, of the people outside the app the organizer described until then; never of both (ADR-0039)',
  })
  medianAge!: number | null;

  @ApiProperty({
    description:
      'How many of the included people the median rests on; fewer than included when the people outside the app are left out of it',
  })
  medianAgeIncluded!: number;

  @ApiProperty({
    type: GenderSplitDto,
    nullable: true,
    description:
      'Adds up the people outside the app and, from three of them on, the registered participants',
  })
  gender!: GenderSplitDto | null;

  static fromDomain(stats: ParticipantStats): ParticipantStatsResponseDto {
    return { ...stats };
  }
}

export class EventDetailResponseDto extends EventListItemResponseDto {
  @ApiProperty()
  description!: string;

  @ApiProperty({ type: String, nullable: true })
  equipment!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contributionNote!: string | null;

  @ApiProperty({ enum: ['PUBLISHED', 'CANCELLED', 'FINISHED', 'NOT_HELD'] })
  status!: EventDetail['status'];

  @ApiProperty({ enum: ['MANUAL', 'AUTOMATIC'] })
  approvalMode!: EventDetail['approvalMode'];

  @ApiProperty({ description: 'ADR-0051: a full event takes substitutes' })
  allowsSubstitutes!: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The most substitutes at once; null: no limit',
  })
  maxSubstitutes!: number | null;

  @ApiProperty({
    description:
      'How many substitutes wait for a seat; who they are only the organizers see',
  })
  substituteCount!: number;

  @ApiProperty({
    description: 'Lets the client offer editing to the organizer',
  })
  organizerId!: string;

  @ApiProperty({ type: String, nullable: true })
  cancellationReason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancellationNote!: string | null;

  @ApiProperty({
    enum: ['PUBLIC', 'GROUP_ONLY', 'PRIVATE'],
    description:
      'GROUP_ONLY: shown to the members of its group only; PRIVATE: to the people on it and whoever has the invite link',
  })
  visibility!: EventDetail['visibility'];

  @ApiProperty({
    type: ParticipantStatsResponseDto,
    nullable: true,
    description:
      'For a signed-in user with premium who neither organizes the event nor has a seat; null for anyone else and until enough participants are included',
  })
  stats!: ParticipantStatsResponseDto | null;

  @ApiProperty({
    enum: STATS_ACCESS,
    description:
      'LOCKED: there is a composition, which premium would show; its figures are not sent. NOT_OFFERED: nothing to show this user, with premium or without',
  })
  statsAccess!: StatsAccess;

  @ApiProperty({
    description: 'Included participants needed before stats are shown',
  })
  statsMinParticipants!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Why an administrator hid the event. Only its organizers ever get a hidden event; null for everyone else',
  })
  hiddenReason!: string | null;

  @ApiProperty({
    type: RatingScoreResponseDto,
    description:
      "The participants' revealed ratings of the event; both null below 3 ratings",
  })
  rating!: RatingScoreResponseDto;

  @ApiProperty({
    type: EventLocationResponseDto,
    nullable: true,
    description:
      'The exact address, when the organizer made it public; null otherwise, when only the people with a seat get it from /participant-info',
  })
  location!: EventLocationResponseDto | null;

  // Declared inline, as the friends' DTOs import this file.
  @ApiPropertyOptional({
    description:
      'My friends who go to or organize the event and let friends see it (by name). Only for a signed-in viewer; a friend who did not allow it is never here nor counted',
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        image: { type: 'string', nullable: true },
      },
    },
  })
  friends?: EventFriend[];

  // The detail with my friends on it; a visitor gets no `friends` at all.
  static fromDomainWithFriends({
    event,
    friends,
    isOrganizerPremium,
  }: EventDetailWithFriends): EventDetailResponseDto {
    return {
      ...EventDetailResponseDto.fromDomainDetail(event),
      ...(friends && {
        friends: friends.map(({ id, name, image }) => ({ id, name, image })),
      }),
      ...(isOrganizerPremium !== undefined && { isOrganizerPremium }),
    };
  }

  static fromDomainDetail(event: EventDetail): EventDetailResponseDto {
    return {
      ...EventListItemResponseDto.fromDomain(event),
      description: event.description,
      equipment: event.equipment,
      contributionNote: event.contributionNote,
      status: event.status,
      approvalMode: event.approvalMode,
      allowsSubstitutes: event.allowsSubstitutes,
      maxSubstitutes: event.maxSubstitutes,
      substituteCount: event.substituteCount,
      organizerId: event.organizerId,
      cancellationReason: event.cancellationReason,
      cancellationNote: event.cancellationNote,
      visibility: event.visibility,
      stats: event.stats
        ? ParticipantStatsResponseDto.fromDomain(event.stats)
        : null,
      statsAccess: event.statsAccess,
      statsMinParticipants: event.statsMinParticipants,
      hiddenReason: event.hiddenReason,
      rating: RatingScoreResponseDto.fromDomain(event.rating),
      location: event.location
        ? EventLocationResponseDto.fromDomain(event.location)
        : null,
    };
  }
}
