import { emailTopicOf } from './email-topics';

describe('emailTopicOf', () => {
  it('finds the topic of a type', () => {
    expect(emailTopicOf('HOSTED_RATING_PROMPT')).toBe('RATINGS');
    expect(emailTopicOf('EVENT_PROMOTED')).toBe('PROMOTIONS');
  });

  it('has none for an e-mail that always comes', () => {
    expect(emailTopicOf('EVENT_CANCELLED')).toBeNull();
    expect(emailTopicOf('PREMIUM_RENEWED')).toBeNull();
  });
});
