import {
  Event,
  EventLocation,
  ParticipantEventInfo,
  VENUE_TYPES,
} from '@/modules/event/domain/event';
import { ActivityResponseDto } from '@/shared/dto/activity.response.dto';
import { ExternalGroupDto } from '@/shared/dto/external-group.dto';
import { ApiProperty } from '@nestjs/swagger';

export class EventLocationResponseDto {
  @ApiProperty()
  street!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty()
  postalCode!: string;

  @ApiProperty()
  country!: string;

  @ApiProperty({ type: String, nullable: true })
  placeName!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  latitude!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  longitude!: number | null;

  static fromDomain(location: EventLocation): EventLocationResponseDto {
    return {
      street: location.street,
      city: location.city,
      postalCode: location.postalCode,
      country: location.country,
      placeName: location.placeName,
      latitude: location.latitude,
      longitude: location.longitude,
    };
  }
}

export class EventResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ type: String, nullable: true })
  equipment!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "An id of one of the app's covers or an own WebP data URL",
  })
  imageUrl!: string | null;

  @ApiProperty({
    enum: ['DRAFT', 'PUBLISHED', 'CANCELLED', 'FINISHED', 'NOT_HELD'],
  })
  status!: Event['status'];

  @ApiProperty({ enum: ['PUBLIC', 'GROUP_ONLY', 'PRIVATE'] })
  visibility!: Event['visibility'];

  @ApiProperty({ enum: VENUE_TYPES })
  venueType!: Event['venueType'];

  @ApiProperty({
    description: 'Whether everyone who sees the event sees its exact address',
  })
  isAddressPublic!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  startAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty()
  minParticipants!: number;

  @ApiProperty()
  maxParticipants!: number;

  @ApiProperty({ description: 'Seats taken by people outside the app' })
  externalOccupiedSpots!: number;

  @ApiProperty({
    type: [ExternalGroupDto],
    description:
      'Who the people outside the app are, as the organizer described them; organizers only',
  })
  externalGroups!: ExternalGroupDto[];

  @ApiProperty({ description: 'Approved participants in the app' })
  approvedCount!: number;

  @ApiProperty({ description: 'externalOccupiedSpots + approvedCount' })
  occupiedSpots!: number;

  @ApiProperty()
  missingToMinimum!: number;

  @ApiProperty()
  freeSpots!: number;

  @ApiProperty({ enum: ['BELOW_MINIMUM', 'MINIMUM_REACHED', 'FULL'] })
  fillState!: Event['fillState'];

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Contribution per seat in CZK, information only',
  })
  contributionAmount!: number | null;

  @ApiProperty({ type: String, nullable: true })
  contributionNote!: string | null;

  @ApiProperty({ type: String, nullable: true })
  externalChatUrl!: string | null;

  @ApiProperty({ type: String, nullable: true })
  accessNote!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contact!: string | null;

  @ApiProperty({ type: EventLocationResponseDto, nullable: true })
  location!: EventLocationResponseDto | null;

  @ApiProperty({ type: ActivityResponseDto })
  activity!: ActivityResponseDto;

  @ApiProperty({ enum: ['MANUAL', 'AUTOMATIC'] })
  approvalMode!: Event['approvalMode'];

  @ApiProperty({ description: 'ADR-0051: a full event takes substitutes' })
  allowsSubstitutes!: boolean;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The most substitutes at once; null: no limit',
  })
  maxSubstitutes!: number | null;

  @ApiProperty()
  organizerId!: string;

  @ApiProperty({ type: String, nullable: true })
  cancellationReason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancellationNote!: string | null;

  static fromDomain(event: Event): EventResponseDto {
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      equipment: event.equipment,
      imageUrl: event.imageUrl,
      status: event.status,
      visibility: event.visibility,
      venueType: event.venueType,
      isAddressPublic: event.isAddressPublic,
      startAt: event.startAt,
      endAt: event.endAt,
      publishedAt: event.publishedAt,
      createdAt: event.createdAt,
      minParticipants: event.minParticipants,
      maxParticipants: event.maxParticipants,
      externalOccupiedSpots: event.externalOccupiedSpots,
      externalGroups: event.externalGroups.map(ExternalGroupDto.fromDomain),
      approvedCount: event.approvedCount,
      occupiedSpots: event.occupiedSpots,
      missingToMinimum: event.missingToMinimum,
      freeSpots: event.freeSpots,
      fillState: event.fillState,
      contributionAmount: event.contributionAmount,
      contributionNote: event.contributionNote,
      contact: event.contact,
      externalChatUrl: event.externalChatUrl,
      accessNote: event.accessNote,
      location: event.location
        ? EventLocationResponseDto.fromDomain(event.location)
        : null,
      activity: ActivityResponseDto.fromDomain(event.activity),
      approvalMode: event.approvalMode,
      allowsSubstitutes: event.allowsSubstitutes,
      maxSubstitutes: event.maxSubstitutes,
      organizerId: event.organizerId,
      cancellationReason: event.cancellationReason,
      cancellationNote: event.cancellationNote,
    };
  }
}

// Only for the organizers and the approved participants of an event.
export class ParticipantEventInfoResponseDto {
  @ApiProperty({ enum: VENUE_TYPES })
  venueType!: ParticipantEventInfo['venueType'];

  @ApiProperty({ type: EventLocationResponseDto, nullable: true })
  location!: EventLocationResponseDto | null;

  @ApiProperty()
  organizerName!: string;

  @ApiProperty({ type: String, nullable: true })
  externalChatUrl!: string | null;

  @ApiProperty({ type: String, nullable: true })
  accessNote!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contact!: string | null;

  static fromDomain(
    info: ParticipantEventInfo,
  ): ParticipantEventInfoResponseDto {
    return {
      venueType: info.venueType,
      location: info.location
        ? EventLocationResponseDto.fromDomain(info.location)
        : null,
      organizerName: info.organizerName,
      contact: info.contact,
      externalChatUrl: info.externalChatUrl,
      accessNote: info.accessNote,
    };
  }
}
