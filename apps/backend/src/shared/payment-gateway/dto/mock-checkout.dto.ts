import {
  MOCK_TEST_CARDS,
  MockCardBehaviour,
} from '@/shared/payment-gateway/mock-payment-gateway';
import { CheckoutPurpose } from '@/shared/payment-gateway/payment-gateway';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

// #297, ADR-0032: the requests and answers of the mock gateway's own page.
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

// The card as filled in on the gateway's page. Only the shape is checked
// here; whether it is a valid test card is `mockCardViolations`.
export class MockPayDto extends MockCheckoutSessionDto {
  @ApiProperty({
    description:
      'A test card number, digits only; any other card is refused (400)',
    example: MOCK_TEST_CARDS[0].number,
  })
  @IsString()
  @Matches(/^\d{12,19}$/)
  cardNumber!: string;

  @ApiProperty({
    description: 'Expiry as MM/YY, in the future',
    example: '12/30',
  })
  @IsString()
  @Matches(/^\d{2}\/\d{2}$/)
  expiry!: string;

  @ApiProperty({
    description: '3 digits, 4 on American Express',
    example: '123',
  })
  @IsString()
  @Matches(/^\d{3,4}$/)
  cvc!: string;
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
      'What is paid for; CARD_VERIFICATION is refunded right after (#299: EVENT_TOPPING, #334: EVENT_PROMOTION)',
  })
  purpose!: CheckoutPurpose;

  @ApiProperty({ type: [MockTestCardResponseDto] })
  testCards!: MockTestCardResponseDto[];
}

export class MockRedirectResponseDto {
  @ApiProperty({ description: 'Back to the shop, with the signed result' })
  redirectUrl!: string;
}
