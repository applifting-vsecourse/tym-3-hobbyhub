import { isPremiumCover, shownCover } from '@/shared/premium/premium-cover';

describe('premium cover', () => {
  it('is told by the start of its id', () => {
    expect(isPremiumCover('premium-koruna')).toBe(true);
    expect(isPremiumCover('florbal')).toBe(false);
    expect(isPremiumCover('data:image/webp;base64,AAAA')).toBe(false);
    expect(isPremiumCover(null)).toBe(false);
  });

  it('shows only while its owner has premium', () => {
    expect(shownCover('premium-koruna', true)).toBe('premium-koruna');
    expect(shownCover('premium-koruna', false)).toBeNull();
  });

  it('leaves every other cover alone', () => {
    expect(shownCover('florbal', false)).toBe('florbal');
    expect(shownCover(null, false)).toBeNull();
  });
});
