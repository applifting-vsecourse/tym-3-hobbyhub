import {
  FREE_WATCHED_EVENTS_LIMIT,
  watchLimitOf,
  watchLimitViolations,
} from './watch-limit';

describe('the limit of watched events without premium', () => {
  it.each([
    [0, []],
    [FREE_WATCHED_EVENTS_LIMIT, ['WATCH_LIMIT_REACHED']],
    [FREE_WATCHED_EVENTS_LIMIT + 3, ['WATCH_LIMIT_REACHED']],
  ])('with %i watched events answers %j', (count, violations) => {
    expect(watchLimitViolations(count, watchLimitOf(false))).toEqual(
      violations,
    );
  });

  it('does not hold with premium', () => {
    expect(watchLimitViolations(10, watchLimitOf(true))).toEqual([]);
  });
});
