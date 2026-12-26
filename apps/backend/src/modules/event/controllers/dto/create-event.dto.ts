import { CharLength } from '@/core/validation/char-length.decorator';
import {
  APPROVAL_MODES,
  ApprovalMode,
  contactKindOf,
  EVENT_ACCESS_NOTE_MAX_LENGTH,
  EVENT_CHAT_URL_MAX_LENGTH,
  EVENT_CITY_MAX_LENGTH,
  EVENT_CONTACT_MAX_LENGTH,
  EVENT_CONTRIBUTION_MAX_AMOUNT,
  EVENT_CONTRIBUTION_NOTE_MAX_LENGTH,
  EVENT_COUNTRY_MAX_LENGTH,
  EVENT_DESCRIPTION_MAX_LENGTH,
  EVENT_EQUIPMENT_MAX_LENGTH,
  EVENT_IMAGE_MAX_LENGTH,
  EVENT_IMAGE_PATTERN,
  EVENT_MAX_SUBSTITUTES_MAX,
  EVENT_MAX_SUBSTITUTES_MIN,
  EVENT_PARTICIPANTS_LIMIT,
  EVENT_PLACE_NAME_MAX_LENGTH,
  EVENT_POSTAL_CODE_MAX_LENGTH,
  EVENT_STREET_MAX_LENGTH,
  EVENT_TITLE_MAX_LENGTH,
  EVENT_TITLE_MIN_LENGTH,
  NEW_EVENT_VISIBILITIES,
  NewEventVisibility,
} from '@/modules/event/domain/event';
import {
  ExternalGroupDto,
  ExternalGroupsField,
} from '@/shared/dto/external-group.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsDefined,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsNotEmptyObject,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidateIf,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

@ValidatorConstraint({ name: 'isContact' })
class IsContactConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && contactKindOf(value) !== null;
  }

  defaultMessage(): string {
    return 'contact must be an e-mail or a phone number';
  }
}

// Optional text: whitespace only counts as not filled in.
const trimToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

// "" would become the number 0, a point in the Gulf of Guinea: blank is no value.
// (Read from the raw object: the number conversion has already turned it into 0.)
const blankToUndefined = ({
  value,
  obj,
  key,
}: {
  value: unknown;
  obj: unknown;
  key: string;
}): unknown =>
  (obj as Record<string, unknown>)[key] === '' ? undefined : value;

export class CreateEventLocationDto {
  @ApiProperty({
    example: 'Chabařovická 4',
    maxLength: EVENT_STREET_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(1, EVENT_STREET_MAX_LENGTH)
  street!: string;

  @ApiProperty({ example: 'Praha 8', maxLength: EVENT_CITY_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(1, EVENT_CITY_MAX_LENGTH)
  city!: string;

  @ApiProperty({ example: '182 00', maxLength: EVENT_POSTAL_CODE_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(1, EVENT_POSTAL_CODE_MAX_LENGTH)
  postalCode!: string;

  @ApiProperty({ example: 'Česko', maxLength: EVENT_COUNTRY_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(1, EVENT_COUNTRY_MAX_LENGTH)
  country!: string;

  @ApiPropertyOptional({
    example: 'ZŠ Kobylisy',
    maxLength: EVENT_PLACE_NAME_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, EVENT_PLACE_NAME_MAX_LENGTH)
  placeName?: string;

  // Not verified against the address: until the server geocodes the
  // position is what the client's address suggestions found, so it is only as
  // trustworthy as the client. Coordinates are shown for public venues only.
  @ApiPropertyOptional({
    example: 50.1297,
    minimum: -90,
    maximum: 90,
    description:
      'Position of the address, from the address suggestions; sent with `longitude` or not at all',
  })
  @Transform(blankToUndefined)
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  latitude?: number;

  @ApiPropertyOptional({ example: 14.4421, minimum: -180, maximum: 180 })
  @Transform(blankToUndefined)
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  longitude?: number;
}

export class CreateEventDto {
  // ADR-0035: Only for a new event: an edit does not take it.
  @ApiPropertyOptional({
    enum: NEW_EVENT_VISIBILITIES,
    default: 'PUBLIC',
    description:
      'PRIVATE: only its organizers, people with a seat and whoever has the invite link see it; needs HobbyHub Premium',
  })
  @IsIn(NEW_EVENT_VISIBILITIES)
  visibility: NewEventVisibility = 'PUBLIC';

  @ApiProperty({
    example: 'Čtvrteční florbal',
    minLength: EVENT_TITLE_MIN_LENGTH,
    maxLength: EVENT_TITLE_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @CharLength(EVENT_TITLE_MIN_LENGTH, EVENT_TITLE_MAX_LENGTH)
  title!: string;

  @ApiProperty({ description: 'Id from GET /api/activities' })
  @IsString()
  @IsNotEmpty()
  activityId!: string;

  @ApiProperty({
    example: 'Rekreační hra pro mírně pokročilé.',
    maxLength: EVENT_DESCRIPTION_MAX_LENGTH,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(0, EVENT_DESCRIPTION_MAX_LENGTH)
  description!: string;

  @ApiPropertyOptional({
    example: 'Vlastní hokejka, sálová obuv',
    maxLength: EVENT_EQUIPMENT_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, EVENT_EQUIPMENT_MAX_LENGTH)
  equipment?: string;

  // ADR-0029: a new event is always at a place (ONLINE is not offered
  // yet, ADR-0006); the organizer only says who sees its exact address.
  @ApiProperty({
    description:
      'true: everyone who sees the event sees its exact address, place name and map pin; false: only the organizers and the people with a seat',
  })
  @IsBoolean()
  isAddressPublic!: boolean;

  @ApiProperty({
    enum: APPROVAL_MODES,
    description:
      'MANUAL: the organizer decides each request; AUTOMATIC: a request takes a free seat at once',
  })
  @IsIn(APPROVAL_MODES)
  approvalMode!: ApprovalMode;

  // ADR-0051: an edit sends the whole form, so leaving these out switches
  // the substitutes on without a limit, as for a new event.
  @ApiPropertyOptional({
    default: true,
    description:
      'Whether a full event takes substitutes, who get a freed seat in their order. Switching them off sends nobody away',
  })
  @IsOptional()
  @IsBoolean()
  allowsSubstitutes?: boolean;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: EVENT_MAX_SUBSTITUTES_MIN,
    maximum: EVENT_MAX_SUBSTITUTES_MAX,
    description:
      'The most substitutes at once; null or left out: no limit. Lowering it sends nobody away',
  })
  @IsOptional()
  @IsInt()
  @Min(EVENT_MAX_SUBSTITUTES_MIN)
  @Max(EVENT_MAX_SUBSTITUTES_MAX)
  maxSubstitutes?: number | null;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  startAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  endAt!: Date;

  @ApiProperty({ type: CreateEventLocationDto })
  @IsDefined()
  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => CreateEventLocationDto)
  location!: CreateEventLocationDto;

  @ApiProperty({ example: 8, minimum: 1, maximum: EVENT_PARTICIPANTS_LIMIT })
  @IsInt()
  @Min(1)
  @Max(EVENT_PARTICIPANTS_LIMIT)
  minParticipants!: number;

  @ApiProperty({ example: 12, minimum: 1, maximum: EVENT_PARTICIPANTS_LIMIT })
  @IsInt()
  @Min(1)
  @Max(EVENT_PARTICIPANTS_LIMIT)
  maxParticipants!: number;

  @ApiProperty({
    example: 4,
    minimum: 0,
    description: 'Seats taken by people outside the app, organizer included',
  })
  @IsInt()
  @Min(0)
  @Max(EVENT_PARTICIPANTS_LIMIT)
  externalOccupiedSpots!: number;

  @ExternalGroupsField(
    'Left out on a new event: none. Left out on an edit: the event keeps its own, which then have to fit.',
  )
  externalGroups?: ExternalGroupDto[];

  @ApiPropertyOptional({
    example: 80,
    minimum: 0,
    description: 'Contribution per seat in CZK, information only',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(EVENT_CONTRIBUTION_MAX_AMOUNT)
  contributionAmount?: number;

  @ApiPropertyOptional({
    example: 'Platí se na místě hotově',
    maxLength: EVENT_CONTRIBUTION_NOTE_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, EVENT_CONTRIBUTION_NOTE_MAX_LENGTH)
  contributionNote?: string;

  @ApiPropertyOptional({
    example: 'https://chat.whatsapp.com/abc123',
    maxLength: EVENT_CHAT_URL_MAX_LENGTH,
    description: 'Link to the group chat, shown to approved participants only',
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, EVENT_CHAT_URL_MAX_LENGTH)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  externalChatUrl?: string;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: EVENT_IMAGE_MAX_LENGTH,
    description:
      "The photo of the event: an id of one of the app's covers or a WebP data URL (data:image/webp;base64,…), at most 2 MB; null (an edit) removes it, leaving it out keeps it",
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(EVENT_IMAGE_MAX_LENGTH)
  @Matches(EVENT_IMAGE_PATTERN)
  imageUrl?: string | null;

  @ApiPropertyOptional({
    example: 'Zvoňte na Novák, kód od vrátnice 1234, 2. patro.',
    maxLength: EVENT_ACCESS_NOTE_MAX_LENGTH,
    description:
      'How to get in, shown to approved participants and the organizers only',
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, EVENT_ACCESS_NOTE_MAX_LENGTH)
  accessNote?: string;

  @ApiPropertyOptional({
    example: '+420 777 123 456',
    maxLength: EVENT_CONTACT_MAX_LENGTH,
    description:
      'E-mail or phone of the organizer, shown to approved participants only',
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, EVENT_CONTACT_MAX_LENGTH)
  @Validate(IsContactConstraint)
  contact?: string;
}
