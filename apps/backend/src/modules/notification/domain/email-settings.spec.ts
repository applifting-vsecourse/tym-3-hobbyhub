import { EMAIL_TOPICS } from '@/shared/unsubscribe/email-topics';
import { disabledTopicsOf, disabledTypesWith } from './email-settings';

describe('email settings', () => {
  it('has everything on for an account that switched nothing off', () => {
    expect(disabledTopicsOf([])).toEqual([]);
  });

  it('stores a topic as its types and reads it back', () => {
    const types = disabledTypesWith([], ['RATINGS', 'REQUESTS']);
    expect(types).toEqual([
      'NEW_REQUESTS',
      'PARTICIPANT_CANCELLED',
      'SUBSTITUTE_TOOK_SEAT',
      'RATING_PROMPT',
      'HOSTED_RATING_PROMPT',
    ]);
    expect(disabledTopicsOf(types)).toEqual(['REQUESTS', 'RATINGS']);
  });

  it('switches a topic on again and leaves types without a switch alone', () => {
    expect(
      disabledTypesWith(['MONTHLY_RECOMMENDATION', 'SPOT_AVAILABLE'], []),
    ).toEqual(['MONTHLY_RECOMMENDATION']);
  });

  it('never switches off what someone would miss', () => {
    const everything = disabledTypesWith([], EMAIL_TOPICS);
    for (const type of [
      'EVENT_CHANGED',
      'EVENT_CANCELLED',
      'EVENT_HIDDEN',
      'EVENT_RESTORED',
      'REQUEST_DECIDED',
      'SUBSTITUTE_PROMOTED',
      'REPORT_RESOLVED',
      'PREMIUM_RENEWED',
      'PREMIUM_RENEWAL_FAILED',
      'PREMIUM_ENDING',
      'PREMIUM_CARD_CHANGED',
    ] as const) {
      expect(everything).not.toContain(type);
    }
  });
});
