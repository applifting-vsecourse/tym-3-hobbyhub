import { EventSeatFacts } from '@/modules/event/domain/event';
import {
  cancelRuleViolations,
  currentRequestOf,
  decisionRuleViolations,
  emailsOrganizersOfNewRequest,
  eventStateViolation,
  joinOutcomeOf,
  joinRuleViolations,
  leaveSubstitutesRuleViolations,
  ParticipationRequest,
  reorderSubstitutesRuleViolations,
  REQUEST_AGAIN_QUIET_HOURS,
  RequestStatus,
} from './participation-request';

const now = new Date('2030-01-01T12:00:00Z');

const anEvent = (overrides: Partial<EventSeatFacts> = {}): EventSeatFacts => ({
  id: 'e1',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  groupId: null,
  inviteToken: null,
  startAt: new Date('2030-01-01T18:00:00Z'),
  endAt: new Date('2030-01-01T20:00:00Z'),
  approvalMode: 'MANUAL',
  organizerIds: ['organizer', 'co-organizer'],
  freeSpots: 3,
  isHidden: false,
  allowsSubstitutes: true,
  maxSubstitutes: null,
  substituteCount: 0,
  hasSeat: false,
  isSubstitute: false,
  ...overrides,
});

const aRequest = (
  status: RequestStatus,
  requestedAt = new Date('2029-12-30T10:00:00Z'),
): ParticipationRequest => ({
  id: `r-${status}-${requestedAt.getTime()}`,
  eventId: 'e1',
  userId: 'u1',
  status,
  message: null,
  requestedAt,
  decidedAt: status === 'PENDING' ? null : requestedAt,
  decisionMessage: null,
});

describe('joinRuleViolations', () => {
  it('lets a stranger ask to join an upcoming event with a free seat', () => {
    expect(joinRuleViolations(anEvent(), 'u1', [], now)).toEqual([]);
  });

  it.each([
    ['a cancelled event', { status: 'CANCELLED' }, 'EVENT_CANCELLED'],
    ['an event that has started', { startAt: now }, 'EVENT_STARTED'],
    ['an event that is over', { status: 'FINISHED' }, 'EVENT_FINISHED'],
    [
      'a published event past its end',
      {
        startAt: new Date('2030-01-01T09:00:00Z'),
        endAt: new Date('2030-01-01T11:00:00Z'),
      },
      'EVENT_FINISHED',
    ],
    ['an event that did not happen', { status: 'NOT_HELD' }, 'EVENT_NOT_HELD'],
    [
      'a full event without substitutes',
      { freeSpots: 0, allowsSubstitutes: false },
      'EVENT_FULL',
    ],
    [
      'a full event with as many substitutes as allowed',
      { freeSpots: 0, maxSubstitutes: 2, substituteCount: 2 },
      'SUBSTITUTES_FULL',
    ],
    ['someone with a seat', { hasSeat: true }, 'HAS_SEAT'],
    [
      'a substitute',
      { freeSpots: 0, isSubstitute: true, substituteCount: 1 },
      'IS_SUBSTITUTE',
    ],
  ] as const)('refuses %s', (_, override, violation) => {
    expect(joinRuleViolations(anEvent(override), 'u1', [], now)).toEqual([
      violation,
    ]);
  });

  it.each(['organizer', 'co-organizer'])('refuses the %s', (userId) => {
    expect(joinRuleViolations(anEvent(), userId, [], now)).toEqual([
      'IS_ORGANIZER',
    ]);
  });

  it('refuses a second request while one is pending', () => {
    expect(
      joinRuleViolations(anEvent(), 'u1', [aRequest('PENDING')], now),
    ).toEqual(['ALREADY_REQUESTED']);
  });

  // ADR-0013: a rejection is final, so the organizer is not asked again.
  it('refuses someone the organizer has rejected', () => {
    expect(
      joinRuleViolations(anEvent(), 'u1', [aRequest('REJECTED')], now),
    ).toEqual(['REJECTED_BEFORE']);
  });

  it.each(['WITHDRAWN', 'CLOSED'] as const)(
    'lets someone ask again after a %s request',
    (status) => {
      expect(
        joinRuleViolations(anEvent(), 'u1', [aRequest(status)], now),
      ).toEqual([]);
    },
  );

  // ADR-0031: the blocked organizer would never see the request.
  it.each(['organizer', 'co-organizer'])(
    'refuses someone who blocked the %s',
    (blockedId) => {
      expect(joinRuleViolations(anEvent(), 'u1', [], now, [blockedId])).toEqual(
        ['BLOCKED_ORGANIZER'],
      );
    },
  );

  it('lets someone ask who blocked only people outside the event', () => {
    expect(joinRuleViolations(anEvent(), 'u1', [], now, ['stranger'])).toEqual(
      [],
    );
  });
});

describe('currentRequestOf', () => {
  it('is nothing for no requests or only ended ones', () => {
    expect(currentRequestOf([])).toBeNull();
    expect(
      currentRequestOf([aRequest('WITHDRAWN'), aRequest('CLOSED')]),
    ).toBeNull();
  });

  it('prefers the pending request over an older decision', () => {
    const pending = aRequest('PENDING', new Date('2029-12-31T10:00:00Z'));
    expect(currentRequestOf([aRequest('WITHDRAWN'), pending])).toBe(pending);
  });

  it('shows the rejection when nothing is pending', () => {
    const rejected = aRequest('REJECTED');
    expect(currentRequestOf([rejected, aRequest('WITHDRAWN')])).toBe(rejected);
  });

  // ADR-0017: after a cancelled seat the old approval stays.
  it('shows a request asked after a cancelled seat over the old approval', () => {
    const approved = aRequest('APPROVED', new Date('2029-12-20T10:00:00Z'));
    const pending = aRequest('PENDING', new Date('2029-12-31T10:00:00Z'));
    const rejected = aRequest('REJECTED', new Date('2029-12-31T10:00:00Z'));
    expect(currentRequestOf([approved, pending])).toBe(pending);
    expect(currentRequestOf([approved, rejected])).toBe(rejected);
  });
});

// Asking again right after withdrawing e-mails nobody.
describe('emailsOrganizersOfNewRequest', () => {
  const withdrawnAgo = (hours: number): ParticipationRequest =>
    aRequest('WITHDRAWN', new Date(now.getTime() - hours * 60 * 60 * 1000));

  it('e-mails about the first request', () => {
    expect(emailsOrganizersOfNewRequest([], now)).toBe(true);
  });

  it('e-mails nobody within the quiet hours of a withdrawal', () => {
    expect(emailsOrganizersOfNewRequest([withdrawnAgo(0)], now)).toBe(false);
    expect(
      emailsOrganizersOfNewRequest(
        [withdrawnAgo(REQUEST_AGAIN_QUIET_HOURS - 0.01)],
        now,
      ),
    ).toBe(false);
  });

  it('e-mails again once the quiet hours are over', () => {
    expect(
      emailsOrganizersOfNewRequest(
        [withdrawnAgo(REQUEST_AGAIN_QUIET_HOURS)],
        now,
      ),
    ).toBe(true);
  });

  it('looks at the latest withdrawal among older ones', () => {
    expect(
      emailsOrganizersOfNewRequest([withdrawnAgo(48), withdrawnAgo(1)], now),
    ).toBe(false);
  });

  // A seat cancelled or an event cancelled is no request taken back.
  it('ignores requests that ended otherwise', () => {
    expect(
      emailsOrganizersOfNewRequest(
        [aRequest('APPROVED', now), aRequest('CLOSED', now)],
        now,
      ),
    ).toBe(true);
  });
});

describe('cancelRuleViolations', () => {
  it('lets a participant cancel any time before the start', () => {
    expect(cancelRuleViolations(anEvent({ hasSeat: true }), now)).toEqual([]);
    const aMinuteBefore = new Date('2030-01-01T17:59:00Z');
    expect(
      cancelRuleViolations(anEvent({ hasSeat: true }), aMinuteBefore),
    ).toEqual([]);
  });

  it('refuses someone without a seat', () => {
    expect(cancelRuleViolations(anEvent(), now)).toEqual(['NO_SEAT']);
  });

  it.each([
    [
      'EVENT_STARTED',
      anEvent({ hasSeat: true }),
      new Date('2030-01-01T18:00:00Z'),
    ],
    [
      'EVENT_FINISHED',
      anEvent({ hasSeat: true }),
      new Date('2030-01-01T21:00:00Z'),
    ],
    ['EVENT_CANCELLED', anEvent({ hasSeat: true, status: 'CANCELLED' }), now],
    ['EVENT_NOT_HELD', anEvent({ hasSeat: true, status: 'NOT_HELD' }), now],
  ])('refuses once the event is %s', (violation, event, at) => {
    expect(cancelRuleViolations(event, at)).toEqual([violation]);
  });
});

describe('decisionRuleViolations', () => {
  it.each(['APPROVE', 'REJECT'] as const)(
    'lets the organizer %s a waiting request before the event starts',
    (decision) => {
      expect(
        decisionRuleViolations(anEvent(), aRequest('PENDING'), decision, now),
      ).toEqual([]);
    },
  );

  it.each([
    ['a cancelled event', { status: 'CANCELLED' }, 'EVENT_CANCELLED'],
    ['an event that has started', { startAt: now }, 'EVENT_STARTED'],
    ['an event that is over', { status: 'FINISHED' }, 'EVENT_FINISHED'],
    ['an event that did not happen', { status: 'NOT_HELD' }, 'EVENT_NOT_HELD'],
    ['an event an administrator hid', { isHidden: true }, 'EVENT_HIDDEN'],
  ] as const)('refuses both decisions on %s', (_, override, violation) => {
    for (const decision of ['APPROVE', 'REJECT'] as const) {
      expect(
        decisionRuleViolations(
          anEvent(override),
          aRequest('PENDING'),
          decision,
          now,
        ),
      ).toEqual([violation]);
    }
  });

  // ADR-0051: approval on a full event makes a substitute.
  it('lets the organizer approve on a full event with room for substitutes', () => {
    expect(
      decisionRuleViolations(
        anEvent({ freeSpots: 0 }),
        aRequest('PENDING'),
        'APPROVE',
        now,
      ),
    ).toEqual([]);
  });

  it('refuses to approve when the substitutes are full too', () => {
    expect(
      decisionRuleViolations(
        anEvent({ freeSpots: 0, maxSubstitutes: 1, substituteCount: 1 }),
        aRequest('PENDING'),
        'APPROVE',
        now,
      ),
    ).toEqual(['SUBSTITUTES_FULL']);
  });

  // Approval takes a seat, rejection does not.
  it('refuses to approve on a full event without substitutes, but lets it reject', () => {
    const full = anEvent({ freeSpots: 0, allowsSubstitutes: false });
    expect(
      decisionRuleViolations(full, aRequest('PENDING'), 'APPROVE', now),
    ).toEqual(['EVENT_FULL']);
    expect(
      decisionRuleViolations(full, aRequest('PENDING'), 'REJECT', now),
    ).toEqual([]);
  });

  it.each(['APPROVED', 'REJECTED', 'WITHDRAWN', 'CLOSED'] as const)(
    'refuses to decide a %s request again',
    (status) => {
      expect(
        decisionRuleViolations(anEvent(), aRequest(status), 'REJECT', now),
      ).toEqual(['NOT_PENDING']);
    },
  );
});

// ADR-0051.
describe('joinOutcomeOf', () => {
  it('gives a free seat to someone new when nobody waits for it', () => {
    expect(joinOutcomeOf(anEvent({ freeSpots: 1 }))).toBe('SEAT');
  });

  it('makes a substitute on a full event', () => {
    expect(joinOutcomeOf(anEvent({ freeSpots: 0 }))).toBe('SUBSTITUTE');
  });

  // The seat is theirs; someone new joins the end of the line.
  it('makes a substitute while others wait for a seat freed a moment ago', () => {
    expect(joinOutcomeOf(anEvent({ freeSpots: 1, substituteCount: 1 }))).toBe(
      'SUBSTITUTE',
    );
  });

  // All of them get a seat and one is left over, so nobody new has to wait.
  it('gives a seat when more are free than people wait', () => {
    expect(joinOutcomeOf(anEvent({ freeSpots: 2, substituteCount: 1 }))).toBe(
      'SEAT',
    );
  });

  it('allows any number without a maximum', () => {
    expect(joinOutcomeOf(anEvent({ freeSpots: 0, substituteCount: 500 }))).toBe(
      'SUBSTITUTE',
    );
  });

  it('takes no more than the maximum', () => {
    expect(
      joinOutcomeOf(
        anEvent({ freeSpots: 0, maxSubstitutes: 3, substituteCount: 2 }),
      ),
    ).toBe('SUBSTITUTE');
    expect(
      joinOutcomeOf(
        anEvent({ freeSpots: 0, maxSubstitutes: 3, substituteCount: 3 }),
      ),
    ).toBe('SUBSTITUTES_FULL');
  });

  // The one waiting gets the free seat, which makes room in the line.
  it('has room in a full line whose first substitute is about to get a seat', () => {
    expect(
      joinOutcomeOf(
        anEvent({ freeSpots: 1, maxSubstitutes: 1, substituteCount: 1 }),
      ),
    ).toBe('SUBSTITUTE');
    expect(
      joinOutcomeOf(
        anEvent({ freeSpots: 1, maxSubstitutes: 1, substituteCount: 2 }),
      ),
    ).toBe('SUBSTITUTES_FULL');
  });

  // A maximum lowered below the count sends nobody away, it only stops new ones.
  it('takes nobody new under a maximum lowered below the count', () => {
    expect(
      joinOutcomeOf(
        anEvent({ freeSpots: 0, maxSubstitutes: 1, substituteCount: 4 }),
      ),
    ).toBe('SUBSTITUTES_FULL');
  });

  it('refuses a full event whose organizer switched substitutes off', () => {
    expect(
      joinOutcomeOf(
        anEvent({ freeSpots: 0, allowsSubstitutes: false, substituteCount: 2 }),
      ),
    ).toBe('EVENT_FULL');
  });
});

describe('leaveSubstitutesRuleViolations', () => {
  it('lets a substitute leave before the start', () => {
    expect(
      leaveSubstitutesRuleViolations(anEvent({ isSubstitute: true }), now),
    ).toEqual([]);
  });

  it('refuses someone who is no substitute', () => {
    expect(leaveSubstitutesRuleViolations(anEvent(), now)).toEqual([
      'NOT_SUBSTITUTE',
    ]);
  });

  it('refuses once the event has started', () => {
    expect(
      leaveSubstitutesRuleViolations(
        anEvent({ isSubstitute: true, startAt: now }),
        now,
      ),
    ).toEqual(['EVENT_STARTED']);
  });
});

describe('reorderSubstitutesRuleViolations', () => {
  it('lets the organizers reorder before the start', () => {
    expect(reorderSubstitutesRuleViolations(anEvent(), now)).toEqual([]);
  });

  it.each<[string, Partial<EventSeatFacts>, string]>([
    ['hidden', { isHidden: true }, 'EVENT_HIDDEN'],
    ['started', { startAt: now }, 'EVENT_STARTED'],
    ['cancelled', { status: 'CANCELLED' }, 'EVENT_CANCELLED'],
  ])('refuses on an event that is %s', (_, override, violation) => {
    expect(reorderSubstitutesRuleViolations(anEvent(override), now)).toEqual([
      violation,
    ]);
  });
});

describe('eventStateViolation', () => {
  it('lets an open event through', () => {
    expect(eventStateViolation(anEvent(), now)).toBeNull();
  });

  it.each([
    ['EVENT_CANCELLED', { status: 'CANCELLED' as const }],
    ['EVENT_NOT_HELD', { status: 'NOT_HELD' as const }],
    ['EVENT_FINISHED', { status: 'FINISHED' as const }],
    ['EVENT_FINISHED', { endAt: new Date('2030-01-01T11:00:00Z') }],
    ['EVENT_STARTED', { startAt: new Date('2030-01-01T12:00:00Z') }],
  ])('reports %s', (violation, override) => {
    expect(eventStateViolation(anEvent(override), now)).toBe(violation);
  });
});
