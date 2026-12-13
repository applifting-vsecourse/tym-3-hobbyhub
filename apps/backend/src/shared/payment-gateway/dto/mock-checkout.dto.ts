import {
  MOCK_TEST_CARDS,
  MockCardBehaviour,
} from '@/shared/payment-gateway/mock-payment-gateway';
import { CheckoutPurpose } from '@/shared/payment-gateway/payment-gateway';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

// ADR-0032: the requests and answers of the mock gateway's own page.
// The session is the signed checkout from the redirect; it is the only proof
// the page needs, as on a real gateway, which knows nothing of our sign-in.

const SESSION_MAX_LENGTH = 4000;

export class MockCheckoutSessionDto {
  @ApiProperty({ description: 'The signed checkout from the redirect' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(SESSION_MAX_LENGTH)
  session!: string;
}

export class MockPayDto extends MockCheckoutSessionDto {
  @ApiProperty({
    description: 'A test card number, digits only; unknown ones are declined',
    example: MOCK_TEST_CARDS[0].number,
  })
  @IsString()
  @Matches(/^\d{12,19}$/)
  cardNumber!: string;
}

export class MockTestCardResponseDto {
  @ApiProperty()
  number!: string;

  @ApiProperty({ enum: MOCK_TEST_CARDS.map((card) => card.behaviour) })
  behaviour!: MockCardBehaviour;
}

export class MockCheckoutResponseDto {
  @ApiProperty({ description: 'In the smallest unit of the currency' })
  amount!: number;

  @ApiProperty({ example: 'CZK' })
  currency!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({
    enum: ['PREMIUM', 'CARD_VERIFICATION', 'EVENT_TOPPING', 'EVENT_PROMOTION'],
    description:
      'What is paid for; CARD_VERIFICATION is refunded right after; EVENT_TOPPING and EVENT_PROMOTION pay for an event',
  })
  purpose!: CheckoutPurpose;

  @ApiProperty({ type: [MockTestCardResponseDto] })
  testCards!: MockTestCardResponseDto[];
}

export class MockRedirectResponseDto {
  @ApiProperty({ description: 'Back to the shop, with the signed result' })
  redirectUrl!: string;
}
