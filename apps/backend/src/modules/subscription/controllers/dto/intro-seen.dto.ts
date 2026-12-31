import {
  PREMIUM_INTROS,
  PremiumIntro,
} from '@/modules/subscription/domain/subscription';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class IntroSeenDto {
  @ApiProperty({ enum: PREMIUM_INTROS })
  @IsIn(PREMIUM_INTROS)
  intro!: PremiumIntro;
}
