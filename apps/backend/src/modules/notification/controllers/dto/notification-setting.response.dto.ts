import { NotificationSetting } from '@/modules/notification/domain/notification-settings';
import {
  SWITCHABLE_NOTIFICATION_TYPES,
  SwitchableNotificationType,
} from '@/shared/unsubscribe/unsubscribe-link';
import { ApiProperty } from '@nestjs/swagger';

export class NotificationSettingResponseDto {
  @ApiProperty({ enum: SWITCHABLE_NOTIFICATION_TYPES })
  type!: SwitchableNotificationType;

  @ApiProperty()
  isEnabled!: boolean;

  static fromDomain({
    type,
    isEnabled,
  }: NotificationSetting): NotificationSettingResponseDto {
    return { type, isEnabled };
  }
}
