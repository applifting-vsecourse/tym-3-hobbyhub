import { notificationSettingsOf } from './notification-settings';

describe('notificationSettingsOf', () => {
  it('is on until switched off', () => {
    expect(notificationSettingsOf([])).toEqual([
      { type: 'EVENT_PROMOTED', isEnabled: true },
    ]);
    expect(notificationSettingsOf(['EVENT_PROMOTED'])).toEqual([
      { type: 'EVENT_PROMOTED', isEnabled: false },
    ]);
  });

  it('leaves out a type that has no switch', () => {
    expect(notificationSettingsOf(['EVENT_MESSAGE'])).toEqual([
      { type: 'EVENT_PROMOTED', isEnabled: true },
    ]);
  });
});
