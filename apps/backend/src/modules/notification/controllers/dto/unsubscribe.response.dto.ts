import { EMAIL_TOPICS, EmailTopic } from '@/shared/unsubscribe/email-topics';
import { ApiProperty } from '@nestjs/swagger';

export class UnsubscribeResponseDto {
  @ApiProperty({
    enum: EMAIL_TOPICS,
    description:
      'What is switched off now. Nothing about the account: the e-mail may have been forwarded',
  })
  topic!: EmailTopic;
}
