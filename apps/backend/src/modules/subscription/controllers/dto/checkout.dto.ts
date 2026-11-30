import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { SubscriptionResponseDto } from './subscription.response.dto';

const RESULT_MAX_LENGTH = 4000;

export class CheckoutResponseDto {
  @ApiProperty({ description: "The gateway's page to send the user to" })
  redirectUrl!: string;
}

// #297, ADR-0032: the signed result the gateway sent back with the user.
export class CompleteCheckoutDto {
  @ApiProperty({ description: 'The `checkout` parameter of the return URL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(RESULT_MAX_LENGTH)
  result!: string;
}

export class CompleteCheckoutResponseDto {
  @ApiProperty({ enum: ['SUCCEEDED', 'FAILED', 'CANCELLED'] })
  outcome!: 'SUCCEEDED' | 'FAILED' | 'CANCELLED';

  @ApiProperty({
    enum: ['SUBSCRIPTION', 'CARD_CHANGE'],
    description: 'Paying for premium, or verifying a new card',
  })
  purpose!: 'SUBSCRIPTION' | 'CARD_CHANGE';

  @ApiProperty({ type: SubscriptionResponseDto })
  subscription!: SubscriptionResponseDto;
}
