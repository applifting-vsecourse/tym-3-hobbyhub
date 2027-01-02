import { CharLength } from '@/core/validation/char-length.decorator';
import {
  ONBOARDING_BIO_MAX_LENGTH,
  ONBOARDING_CITY_MAX_LENGTH,
  ONBOARDING_COUNTRY_MAX_LENGTH,
  ONBOARDING_DISTRICT_MAX_LENGTH,
  ONBOARDING_POSTAL_CODE_MAX_LENGTH,
  ONBOARDING_STREET_MAX_LENGTH,
  TRAVEL_RADIUS_DEFAULT_KM,
  TRAVEL_RADIUS_MAX_KM,
  TRAVEL_RADIUS_MIN_KM,
} from '@/modules/onboarding/domain/onboarding';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// Optional text: whitespace only counts as not filled in.
const trimToUndefined = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || undefined : value;

// A sanity cap, not a product limit: there are far fewer activities than this.
const MAX_ACTIVITIES = 100;

export class InterestDto {
  @ApiProperty({ description: 'Id from GET /api/activities' })
  @IsString()
  @IsNotEmpty()
  activityId!: string;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Id from GET /api/levels; how well the user plays it, optional',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  levelId?: string | null;
}

export class SaveActivitiesDto {
  @ApiProperty({ type: [InterestDto], description: 'At least one activity' })
  @IsArray()
  @ArrayMaxSize(MAX_ACTIVITIES)
  // Without this a nested array or a string is not an item to validate, and
  // ValidateNested lets it through.
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => InterestDto)
  items!: InterestDto[];
}

// A town or its part is enough; the street and the postal code are optional.
export class SaveLocationDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Sokolovská 12',
    maxLength: ONBOARDING_STREET_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(1, ONBOARDING_STREET_MAX_LENGTH)
  street?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Praha 7',
    maxLength: ONBOARDING_DISTRICT_MAX_LENGTH,
    description: 'The part of the town, when it was picked without a street',
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(1, ONBOARDING_DISTRICT_MAX_LENGTH)
  district?: string | null;

  @ApiProperty({ example: 'Praha', maxLength: ONBOARDING_CITY_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(1, ONBOARDING_CITY_MAX_LENGTH)
  city!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '186 00',
    maxLength: ONBOARDING_POSTAL_CODE_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(1, ONBOARDING_POSTAL_CODE_MAX_LENGTH)
  postalCode?: string | null;

  @ApiProperty({ example: 'Česko', maxLength: ONBOARDING_COUNTRY_MAX_LENGTH })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @CharLength(1, ONBOARDING_COUNTRY_MAX_LENGTH)
  country!: string;

  @ApiProperty({ example: 50.0942, minimum: -90, maximum: 90 })
  @Type(() => Number)
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: 14.4421, minimum: -180, maximum: 180 })
  @Type(() => Number)
  @IsLongitude()
  longitude!: number;

  @ApiProperty({
    minimum: TRAVEL_RADIUS_MIN_KM,
    maximum: TRAVEL_RADIUS_MAX_KM,
    default: TRAVEL_RADIUS_DEFAULT_KM,
  })
  @IsInt()
  @Min(TRAVEL_RADIUS_MIN_KM)
  @Max(TRAVEL_RADIUS_MAX_KM)
  travelRadiusKm!: number;
}

export class SaveProfileDto {
  @ApiPropertyOptional({
    nullable: true,
    description:
      'Profile picture: a WebP data URL (data:image/webp;base64,…, at most 2 MB) or an illustration "avatar:<name>"; omitted or null leaves it as it is',
  })
  @IsOptional()
  @IsString()
  image?: string | null;

  @ApiPropertyOptional({
    example: 'Hraju rok, rád zkusím nové aktivity.',
    maxLength: ONBOARDING_BIO_MAX_LENGTH,
  })
  @Transform(trimToUndefined)
  @IsOptional()
  @IsString()
  @CharLength(0, ONBOARDING_BIO_MAX_LENGTH)
  bio?: string;
}
