import {
  SWITCHABLE_NOTIFICATION_TYPES,
  SwitchableNotificationType,
} from '@/shared/unsubscribe/unsubscribe-link';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn } from 'class-validator';

export class NotificationSettingParam {
  @ApiProperty({ enum: SWITCHABLE_NOTIFICATION_TYPES })
  @IsIn(SWITCHABLE_NOTIFICATION_TYPES)
  type!: SwitchableNotificationType;
}

export class ChangeNotificationSettingDto {
  @ApiProperty()
  @IsBoolean()
  isEnabled!: boolean;
}
