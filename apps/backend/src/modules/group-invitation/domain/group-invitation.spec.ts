import {
  GROUP_INVITATION_DAILY_LIMIT,
  hashInvitationToken,
  invitationExpiryOf,
  invitationStateOf,
  invitationViolations,
  newInvitationToken,
  normalizeInvitationEmail,
  shownInvitationViolations,
} from './group-invitation';

const now = new Date('2030-01-01T12:00:00Z');
const viewer = { email: 'Petr@Example.com', emailVerified: true };
const pending = {
  status: 'PENDING' as const,
  expiresAt: new Date('2030-01-05T12:00:00Z'),
  email: 'petr@example.com',
};

describe('group invitation', () => {
  it('stores an address in lower case, without spaces', () => {
    expect(normalizeInvitationEmail('  Petr.Novak@Example.COM ')).toBe(
      'petr.novak@example.com',
    );
  });

  it('expires 7 days after it was sent', () => {
    expect(invitationExpiryOf(now)).toEqual(new Date('2030-01-08T12:00:00Z'));
  });

  it('makes a fresh token every time and keeps only its hash', () => {
    const token = newInvitationToken();
    expect(token).toMatch(/^[\w-]{32}$/);
    expect(newInvitationToken()).not.toBe(token);
    expect(hashInvitationToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInvitationToken(token)).toBe(hashInvitationToken(token));
  });

  describe('invitationViolations', () => {
    const allowed = {
      groupStatus: 'ACTIVE' as const,
      inviteeRole: null,
      isBlocked: false,
      sentInLast24h: 0,
    };

    it('lets an admin invite someone who is not in the group', () => {
      expect(invitationViolations(allowed)).toEqual([]);
    });

    it.each([
      [{ groupStatus: 'CANCELLED' as const }, 'GROUP_CANCELLED'],
      [{ inviteeRole: 'MEMBER' as const }, 'IS_MEMBER'],
      [{ inviteeRole: 'OWNER' as const }, 'IS_MEMBER'],
      [{ isBlocked: true }, 'BLOCKED'],
      [{ sentInLast24h: GROUP_INVITATION_DAILY_LIMIT }, 'DAILY_LIMIT'],
    ])('refuses %o with %s', (overrides, violation) => {
      expect(invitationViolations({ ...allowed, ...overrides })).toEqual([
        violation,
      ]);
    });

    it('hides from a typed address what only an account can be', () => {
      expect(
        shownInvitationViolations(
          ['IS_MEMBER', 'BLOCKED', 'DAILY_LIMIT'],
          true,
        ),
      ).toEqual(['DAILY_LIMIT']);
      expect(
        shownInvitationViolations(['IS_MEMBER', 'BLOCKED'], false),
      ).toEqual(['IS_MEMBER', 'BLOCKED']);
    });

    it('allows the last invitation under the daily limit', () => {
      expect(
        invitationViolations({
          ...allowed,
          sentInLast24h: GROUP_INVITATION_DAILY_LIMIT - 1,
        }),
      ).toEqual([]);
    });
  });

  describe('invitationStateOf', () => {
    const state = (
      overrides: Partial<Parameters<typeof invitationStateOf>[0]>,
    ): string =>
      invitationStateOf({
        invitation: pending,
        viewer,
        viewerRole: null,
        isBlockedWithAdmin: false,
        now,
        ...overrides,
      });

    it('is valid for the account with the invited address, in any case', () => {
      expect(state({})).toBe('VALID');
    });

    // ADR-0045: a forwarded link lets nobody else in, even when the invited
    // address has no account yet.
    it('is for someone else on any other address', () => {
      expect(
        state({ viewer: { email: 'jana@example.com', emailVerified: true } }),
      ).toBe('NOT_FOR_YOU');
    });

    it('no longer holds once the person and an admin are in a block', () => {
      expect(state({ isBlockedWithAdmin: true })).toBe('INVALID');
    });

    it.each(['ACCEPTED', 'DECLINED', 'REVOKED'] as const)(
      'is invalid once %s',
      (status) => {
        expect(state({ invitation: { ...pending, status } })).toBe('INVALID');
      },
    );

    it('is invalid from the moment it expires', () => {
      expect(state({ invitation: { ...pending, expiresAt: now } })).toBe(
        'INVALID',
      );
    });

    it('shows nothing without an invitation or to a member', () => {
      expect(state({ invitation: null })).toBe('NONE');
      expect(state({ viewerRole: 'MEMBER' })).toBe('NONE');
    });

    it('asks to verify the e-mail before accepting', () => {
      expect(state({ viewer: { ...viewer, emailVerified: false } })).toBe(
        'EMAIL_NOT_VERIFIED',
      );
    });
  });
});
