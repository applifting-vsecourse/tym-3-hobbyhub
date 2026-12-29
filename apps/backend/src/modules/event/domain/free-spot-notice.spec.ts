import { freeSpotAudience } from './free-spot-notice';

const now = new Date('2030-01-10T12:00:00Z');
const inMinutes = (minutes: number): Date =>
  new Date(now.getTime() + minutes * 60 * 1000);

const audience = (
  premium: string[],
  startAt: Date = inMinutes(24 * 60),
): ReturnType<typeof freeSpotAudience> =>
  freeSpotAudience({
    watcherIds: ['w1', 'gold', 'w2'],
    premiumIds: new Set(premium),
    startAt,
    now,
  });

describe('freeSpotAudience', () => {
  it('tells people with premium first and the others 15 minutes later', () => {
    expect(audience(['gold'])).toEqual({
      first: ['gold'],
      later: ['w1', 'w2'],
      laterAt: inMinutes(15),
    });
  });

  it('makes nobody wait when no one watching has premium', () => {
    expect(audience([])).toMatchObject({
      first: ['w1', 'gold', 'w2'],
      later: [],
    });
  });

  it.each([
    ['starts in exactly 2 hours', 120, 0],
    ['starts in a little over 2 hours', 121, 2],
  ])('when the event %s', (_, minutes, waiting) => {
    expect(audience(['gold'], inMinutes(minutes)).later).toHaveLength(waiting);
  });
});
