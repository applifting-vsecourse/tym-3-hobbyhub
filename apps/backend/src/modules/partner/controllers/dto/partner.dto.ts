import {
  PARTNER_SWIPE_DIRECTIONS,
  PartnerSwipeDirection,
} from '@/modules/partner/domain/partner';
import { Gender, GENDERS } from '@/shared/auth/registration/registration';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';

// #302, ADR-0038: the owner's switches. Both come together; whose they are is
// the session.
export class UpdatePartnerSettingsDto {
  @ApiProperty({ description: 'In the deck of others, and searching' })
  @IsBoolean()
  isEnabled!: boolean;

  @ApiProperty({
    description:
      'Searchers see the gender, and the owner may filter by it; needs a gender in the profile',
  })
  @IsBoolean()
  showsGender!: boolean;
}

export class PartnerDeckQuery {
  @ApiPropertyOptional({
    enum: GENDERS,
    description: 'Only people who show this gender; needs showing your own',
  })
  @IsOptional()
  @IsIn(GENDERS)
  gender?: Gender;
}

export class SwipePartnerDto {
  @ApiProperty({ enum: PARTNER_SWIPE_DIRECTIONS })
  @IsIn(PARTNER_SWIPE_DIRECTIONS)
  direction!: PartnerSwipeDirection;
}
