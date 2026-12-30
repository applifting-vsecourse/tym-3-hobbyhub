import {
  eventLimitOf,
  eventLimitViolations,
  FREE_EVENTS_LIMIT,
} from './event-limit';

describe('the limit of events without premium', () => {
  it.each([
    [0, []],
    [FREE_EVENTS_LIMIT - 1, []],
    [FREE_EVENTS_LIMIT, ['EVENT_LIMIT_REACHED']],
    // Left over from a premium that ended.
    [FREE_EVENTS_LIMIT + 4, ['EVENT_LIMIT_REACHED']],
  ])('with %i events on answers %j', (count, violations) => {
    expect(eventLimitViolations(count, eventLimitOf(false))).toEqual(
      violations,
    );
  });

  it('does not hold with premium', () => {
    expect(eventLimitViolations(50, eventLimitOf(true))).toEqual([]);
  });
});
