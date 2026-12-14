import {
  currentPositionOf,
  hasGroupAdminRights,
  isPubliclyVisible,
  MemberAction,
  memberActionViolations,
} from '@/modules/group/domain/group';

describe('hasGroupAdminRights', () => {
  it.each([
    ['OWNER', true],
    ['ADMIN', true],
    ['MEMBER', false],
  ] as const)('%s → %s', (role, expected) => {
    expect(hasGroupAdminRights(role)).toBe(expected);
  });
});

describe('isPubliclyVisible', () => {
  it.each([
    ['PUBLIC', 'ACTIVE', true],
    ['PUBLIC', 'CANCELLED', false],
    ['PRIVATE', 'ACTIVE', false],
    ['PRIVATE', 'CANCELLED', false],
  ] as const)('%s and %s → %s', (visibility, status, expected) => {
    expect(isPubliclyVisible({ visibility, status })).toBe(expected);
  });
});

describe('memberActionViolations', () => {
  const remove: MemberAction = { kind: 'remove' };
  const makeAdmin: MemberAction = { kind: 'setRole', role: 'ADMIN' };
  const demote: MemberAction = { kind: 'setRole', role: 'MEMBER' };
  const transfer: MemberAction = { kind: 'transferOwnership' };

  it.each([
    ['OWNER', 'MEMBER', remove, []],
    ['OWNER', 'ADMIN', remove, []],
    ['ADMIN', 'MEMBER', remove, []],
    ['ADMIN', 'ADMIN', remove, ['NOT_ALLOWED']],
    ['MEMBER', 'MEMBER', remove, ['NOT_ALLOWED']],
    ['ADMIN', 'OWNER', remove, ['NOT_ALLOWED']],
    ['OWNER', 'MEMBER', makeAdmin, []],
    ['OWNER', 'ADMIN', demote, []],
    ['ADMIN', 'MEMBER', makeAdmin, ['NOT_ALLOWED']],
    ['ADMIN', 'ADMIN', demote, ['NOT_ALLOWED']],
    ['ADMIN', 'OWNER', demote, ['NOT_ALLOWED']],
    ['OWNER', 'MEMBER', transfer, []],
    ['OWNER', 'ADMIN', transfer, []],
    ['ADMIN', 'MEMBER', transfer, ['NOT_ALLOWED']],
    ['MEMBER', 'ADMIN', transfer, ['NOT_ALLOWED']],
  ] as const)('%s → %s, %o: %o', (actorRole, targetRole, action, expected) => {
    expect(
      memberActionViolations(
        { userId: 'actor', role: actorRole },
        { userId: 'target', role: targetRole },
        action,
      ),
    ).toEqual(expected);
  });

  it.each([remove, makeAdmin, transfer])(
    'refuses acting on oneself: %o',
    (action) => {
      expect(
        memberActionViolations(
          { userId: 'me', role: 'OWNER' },
          { userId: 'me', role: 'OWNER' },
          action,
        ),
      ).toEqual(['ACTING_ON_SELF']);
    },
  );
});

describe('currentPositionOf', () => {
  const now = new Date('2030-01-10T12:00:00Z');
  const home = { latitude: 50.08, longitude: 14.42 };
  const temporary = { latitude: 49.19, longitude: 16.61 };

  it('uses the temporary place while it is valid', () => {
    expect(
      currentPositionOf(
        { home, temporary, temporaryValidUntil: new Date('2030-01-11') },
        now,
      ),
    ).toEqual(temporary);
  });

  it('falls back to home once the temporary place has expired', () => {
    expect(
      currentPositionOf(
        { home, temporary, temporaryValidUntil: new Date('2030-01-09') },
        now,
      ),
    ).toEqual(home);
  });

  it('falls back to home when the temporary place has no coordinates', () => {
    expect(
      currentPositionOf(
        { home, temporary: null, temporaryValidUntil: new Date('2030-01-11') },
        now,
      ),
    ).toEqual(home);
  });

  it('is null without any position', () => {
    expect(
      currentPositionOf(
        { home: null, temporary: null, temporaryValidUntil: null },
        now,
      ),
    ).toBeNull();
  });
});
