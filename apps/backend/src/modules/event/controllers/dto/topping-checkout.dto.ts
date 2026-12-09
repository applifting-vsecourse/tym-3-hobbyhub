import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const RESULT_MAX_LENGTH = 4000;

// #299, ADR-0038: paying for one more topping once the month's are spent.
export class ToppingCheckoutResponseDto {
  @ApiProperty({ description: "The gateway's page to send the user to" })
  redirectUrl!: string;
}

// The signed result the gateway sent back with the user to the event.
export class CompleteToppingCheckoutDto {
  @ApiProperty({ description: 'The `checkout` parameter of the return URL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(RESULT_MAX_LENGTH)
  result!: string;
}

export class CompleteToppingCheckoutResponseDto {
  @ApiProperty({
    enum: ['SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED'],
    description:
      'SUCCEEDED: paid and topped. REFUNDED: paid, but the event could no longer be topped (started, cancelled, hidden, topped meanwhile, premium over), so the payment is returned',
  })
  outcome!: 'SUCCEEDED' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The event paid for; null once it is gone',
  })
  eventId!: string | null;
}
