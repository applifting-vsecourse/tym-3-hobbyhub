import { ActivityResponseDto } from '@/modules/activity/controllers/dto/activity.response.dto';
import { LevelResponseDto } from '@/modules/level/controllers/dto/level.response.dto';
import {
  PARTNER_DISTANCE_BANDS,
  PartnerAllowance,
  PartnerCard,
  PartnerDistanceBand,
  PartnerSettings,
  PartnerSwipeResult,
} from '@/modules/partner/domain/partner';
import type {
  PartnerDeck,
  PartnerSwipe,
} from '@/modules/partner/services/partner.service';
import { Gender, GENDERS } from '@/shared/auth/registration/registration';
import { ApiProperty } from '@nestjs/swagger';

export class PartnerSettingsResponseDto {
  @ApiProperty()
  isEnabled!: boolean;

  @ApiProperty({ description: 'Shown to searchers, and filtering allowed' })
  showsGender!: boolean;

  @ApiProperty({ description: 'The profile has a gender to show' })
  hasGender!: boolean;

  @ApiProperty({ description: 'The profile has a home; the deck needs one' })
  hasHome!: boolean;

  static fromDomain(settings: PartnerSettings): PartnerSettingsResponseDto {
    return { ...settings };
  }
}

export class PartnerAllowanceResponseDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: '"Chci hrát spolu" left today; null: no limit (premium)',
  })
  likesLeft!: number | null;

  @ApiProperty()
  likesPerDay!: number;

  @ApiProperty({ description: 'The next midnight in Prague' })
  resetsAt!: Date;

  static fromDomain(allowance: PartnerAllowance): PartnerAllowanceResponseDto {
    return { ...allowance };
  }
}

export class PartnerSharedActivityResponseDto {
  @ApiProperty({ type: ActivityResponseDto })
  activity!: ActivityResponseDto;

  @ApiProperty({ type: LevelResponseDto, nullable: true })
  level!: LevelResponseDto | null;
}

export class PartnerGroupResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;
}

// One card. Never the age, the home, an exact distance or where the person
// goes (visibility matrix, ADR-0038).
export class PartnerCardResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ description: 'The nickname (ADR-0025)' })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  image!: string | null;

  @ApiProperty({ type: String, nullable: true })
  cover!: string | null;

  @ApiProperty({ type: String, nullable: true })
  bio!: string | null;

  @ApiProperty({ type: [PartnerSharedActivityResponseDto] })
  sharedActivities!: PartnerSharedActivityResponseDto[];

  @ApiProperty({ enum: PARTNER_DISTANCE_BANDS })
  distance!: PartnerDistanceBand;

  @ApiProperty({ type: [PartnerGroupResponseDto] })
  sharedGroups!: PartnerGroupResponseDto[];

  @ApiProperty({ description: 'Events they went to or organized' })
  eventsCount!: number;

  @ApiProperty({
    enum: GENDERS,
    nullable: true,
    description: 'Only when they show it',
  })
  gender!: Gender | null;

  static fromDomain(card: PartnerCard): PartnerCardResponseDto {
    return {
      id: card.id,
      name: card.name,
      image: card.image,
      cover: card.cover,
      bio: card.bio,
      sharedActivities: card.sharedActivities.map(({ activity, level }) => ({
        activity: {
          id: activity.id,
          name: activity.name,
          icon: activity.icon,
          defaultMinParticipants: activity.defaultMinParticipants,
          defaultMaxParticipants: activity.defaultMaxParticipants,
        },
        level: level && { id: level.id, name: level.name },
      })),
      distance: card.distance,
      sharedGroups: card.sharedGroups.map(({ id, name }) => ({ id, name })),
      eventsCount: card.eventsCount,
      gender: card.gender,
    };
  }
}

export class PartnerDeckResponseDto {
  @ApiProperty({ type: PartnerSettingsResponseDto })
  settings!: PartnerSettingsResponseDto;

  @ApiProperty({ type: PartnerAllowanceResponseDto })
  allowance!: PartnerAllowanceResponseDto;

  @ApiProperty({
    type: [PartnerCardResponseDto],
    description:
      'The next cards; empty when off, without a home, at the daily limit, or nobody is left',
  })
  cards!: PartnerCardResponseDto[];

  static fromDomain(deck: PartnerDeck): PartnerDeckResponseDto {
    return {
      settings: PartnerSettingsResponseDto.fromDomain(deck.settings),
      allowance: PartnerAllowanceResponseDto.fromDomain(deck.allowance),
      cards: deck.cards.map((card) => PartnerCardResponseDto.fromDomain(card)),
    };
  }
}

export class PartnerSwipeResponseDto {
  @ApiProperty({
    enum: ['PASSED', 'LIKED', 'MATCHED'],
    description: 'MATCHED: the other one liked back, you are friends now',
  })
  result!: PartnerSwipeResult;

  @ApiProperty({ type: PartnerAllowanceResponseDto })
  allowance!: PartnerAllowanceResponseDto;

  static fromDomain(swipe: PartnerSwipe): PartnerSwipeResponseDto {
    return {
      result: swipe.result,
      allowance: PartnerAllowanceResponseDto.fromDomain(swipe.allowance),
    };
  }
}
