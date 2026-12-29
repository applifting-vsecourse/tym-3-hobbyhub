import {
  FREE_OWNED_GROUPS_LIMIT,
  groupLimitOf,
  groupLimitViolations,
} from './group-limit';

describe('the limit of owned groups without premium', () => {
  it.each([
    [0, []],
    [FREE_OWNED_GROUPS_LIMIT, ['GROUP_LIMIT_REACHED']],
    [FREE_OWNED_GROUPS_LIMIT + 2, ['GROUP_LIMIT_REACHED']],
  ])('with %i owned groups answers %j', (count, violations) => {
    expect(groupLimitViolations(count, groupLimitOf(false))).toEqual(
      violations,
    );
  });

  it('does not hold with premium', () => {
    expect(groupLimitViolations(10, groupLimitOf(true))).toEqual([]);
  });
});
