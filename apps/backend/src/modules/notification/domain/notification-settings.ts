import {
  SWITCHABLE_NOTIFICATION_TYPES,
  SwitchableNotificationType,
} from '@/shared/unsubscribe/unsubscribe-link';
import { NotificationType } from './notification';

// ADR-0059: what a person may switch off. Stored the other way round, as the
// types switched off, so everything is on until they say otherwise.
export type NotificationSetting = {
  type: SwitchableNotificationType;
  isEnabled: boolean;
};

export const notificationSettingsOf = (
  disabled: readonly NotificationType[],
): NotificationSetting[] =>
  SWITCHABLE_NOTIFICATION_TYPES.map((type) => ({
    type,
    isEnabled: !disabled.includes(type),
  }));

/** The link was cut, changed, or signed by someone else. */
export const INVALID_UNSUBSCRIBE_LINK = 'INVALID_UNSUBSCRIBE_LINK';
