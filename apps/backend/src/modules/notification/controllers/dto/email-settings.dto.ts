import {
  EMAIL_TOPICS,
  EmailTopic,
} from '@/modules/notification/domain/email-settings';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsIn } from 'class-validator';

// The same shape both ways: the answer is what was saved.
export class EmailSettingsDto {
  @ApiProperty({
    enum: EMAIL_TOPICS,
    isArray: true,
    description:
      'The topics I get no e-mail about; everything else comes. The bell shows them all the same, except PROMOTIONS: who switches those off is not picked as a recipient, so the bell stays quiet too',
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(EMAIL_TOPICS, { each: true })
  disabledTopics!: EmailTopic[];
}
