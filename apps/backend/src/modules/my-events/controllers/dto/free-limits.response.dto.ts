import { FreeLimitsUse, LimitUse } from '@/modules/my-events/domain/my-events';
import { ApiProperty } from '@nestjs/swagger';

export class LimitUseResponseDto {
  @ApiProperty({ description: 'What the user has that counts to the limit' })
  count!: number;

  @ApiProperty({ description: 'How many they could have without premium' })
  freeLimit!: number;

  static fromDomain({ count, freeLimit }: LimitUse): LimitUseResponseDto {
    return { count, freeLimit };
  }
}

export class FreeLimitsResponseDto {
  @ApiProperty({
    type: LimitUseResponseDto,
    description: 'Published events the user is the main organizer of, not over',
  })
  events!: LimitUseResponseDto;

  @ApiProperty({
    type: LimitUseResponseDto,
    description: 'Events ahead the user watches for a free seat',
  })
  watching!: LimitUseResponseDto;

  static fromDomain(use: FreeLimitsUse): FreeLimitsResponseDto {
    return {
      events: LimitUseResponseDto.fromDomain(use.events),
      watching: LimitUseResponseDto.fromDomain(use.watching),
    };
  }
}
