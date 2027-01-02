import { Onboarding } from '@/modules/onboarding/domain/onboarding';
import { ActivityResponseDto } from '@/shared/dto/activity.response.dto';
import { LevelResponseDto } from '@/shared/dto/level.response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class InterestResponseDto {
  @ApiProperty({ type: ActivityResponseDto })
  activity!: ActivityResponseDto;

  @ApiProperty({ type: LevelResponseDto, nullable: true })
  level!: LevelResponseDto | null;
}

export class HomeAddressResponseDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null when only the town or its part was given',
  })
  street!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Praha 7',
    description: 'The part of the town, when it was picked without a street',
  })
  district!: string | null;

  @ApiProperty()
  city!: string;

  @ApiProperty({ type: String, nullable: true })
  postalCode!: string | null;

  @ApiProperty()
  country!: string;

  @ApiProperty()
  latitude!: number;

  @ApiProperty()
  longitude!: number;
}

export class OnboardingResponseDto {
  @ApiProperty({ description: 'Steps done or skipped, 0 to 3' })
  stepsDone!: number;

  @ApiProperty({
    description:
      'The wizard ended but the profile has no activities or no home address yet',
  })
  skipped!: boolean;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Set once the wizard ended, finished or skipped',
  })
  completedAt!: Date | null;

  @ApiProperty({ type: [InterestResponseDto] })
  interests!: InterestResponseDto[];

  @ApiProperty({ type: HomeAddressResponseDto, nullable: true })
  address!: HomeAddressResponseDto | null;

  @ApiProperty({ type: Number, nullable: true })
  travelRadiusKm!: number | null;

  @ApiProperty({ type: String, nullable: true })
  bio!: string | null;

  @ApiProperty({ type: String, nullable: true })
  image!: string | null;

  static fromDomain(onboarding: Onboarding): OnboardingResponseDto {
    return {
      stepsDone: onboarding.stepsDone,
      skipped: onboarding.skipped,
      completedAt: onboarding.completedAt,
      interests: onboarding.interests.map((interest) => ({
        activity: ActivityResponseDto.fromDomain(interest.activity),
        level: interest.level
          ? LevelResponseDto.fromDomain(interest.level)
          : null,
      })),
      address: onboarding.address ? { ...onboarding.address } : null,
      travelRadiusKm: onboarding.travelRadiusKm,
      bio: onboarding.bio,
      image: onboarding.image,
    };
  }
}
