import { PromotionCheckoutCompletion } from '@/modules/event-promotion/services/event-promotions.service';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PromotionRecipientsDto } from './event-promotion.response.dto';

const RESULT_MAX_LENGTH = 4000;

// #334, ADR-0038: paying for one more promotion once the month's are used.
export class PromotionCheckoutResponseDto {
  @ApiProperty({ description: "The gateway's page to send the user to" })
  redirectUrl!: string;
}

// The signed result the gateway sent back with the user to the event.
export class CompletePromotionCheckoutDto {
  @ApiProperty({ description: 'The `checkout` parameter of the return URL' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(RESULT_MAX_LENGTH)
  result!: string;
}

export class CompletePromotionCheckoutResponseDto {
  @ApiProperty({
    enum: ['SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED'],
    description:
      'SUCCEEDED: paid and promoted. REFUNDED: paid, but the event could no longer be promoted (started, full, cancelled, hidden, promoted meanwhile, nobody left to ask, premium over), so the payment is returned',
  })
  outcome!: PromotionCheckoutCompletion['outcome'];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The event paid for; null once it is gone',
  })
  eventId!: string | null;

  @ApiProperty({
    type: PromotionRecipientsDto,
    nullable: true,
    description: 'Whom the promotion reached; null unless it was promoted',
  })
  recipients!: PromotionRecipientsDto | null;

  static fromDomain(
    completion: PromotionCheckoutCompletion,
  ): CompletePromotionCheckoutResponseDto {
    return {
      outcome: completion.outcome,
      eventId: completion.eventId,
      recipients: completion.recipients && {
        size: completion.recipients.size,
        count: completion.recipients.count,
      },
    };
  }
}
