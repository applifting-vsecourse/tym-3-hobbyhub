import {
  accountViolations,
  addMonth,
  cancelViolations,
  cardChangeViolations,
  checkoutViolations,
  hasPremiumAt,
  hasRunOut,
  isEndingNoticeDue,
  isRenewalDue,
  nextPeriod,
  periodPaidAt,
  PREMIUM_TEASER_SNOOZE_MS,
  resumeViolations,
  Subscription,
  teaserHiddenUntil,
} from './subscription';

// #297, ADR-0032.

const NOW = new Date('2030-01-15T12:00:00Z');
const later = (ms: number): Date => new Date(NOW.getTime() + ms);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const subscription = (extra: Partial<Subscription> = {}): Subscription => ({
  userId: 'u1',
  status: 'ACTIVE',
  currentPeriodStart: later(-10 * DAY),
  currentPeriodEnd: later(20 * DAY),
  cancelAtPeriodEnd: false,
  paymentMethodId: 'mock_pm_ok_1',
  paymentMethodLast4: '4242',
  ...extra,
});

describe('hasPremiumAt', () => {
  it('is premium until the paid period ends, whatever the status', () => {
    expect(hasPremiumAt(subscription(), NOW)).toBe(true);
    expect(hasPremiumAt(subscription({ status: 'EXPIRED' }), NOW)).toBe(true);
    expect(hasPremiumAt(subscription({ cancelAtPeriodEnd: true }), NOW)).toBe(
      true,
    );
  });

  it('is not premium from the end of the period, or without a subscription', () => {
    expect(hasPremiumAt(subscription({ currentPeriodEnd: NOW }), NOW)).toBe(
      false,
    );
    expect(hasPremiumAt(null, NOW)).toBe(false);
  });
});

describe('addMonth', () => {
  it.each([
    ['2030-01-15T12:00:00.000Z', '2030-02-15T12:00:00.000Z'],
    ['2030-01-31T08:30:00.000Z', '2030-02-28T08:30:00.000Z'],
    ['2032-01-31T08:30:00.000Z', '2032-02-29T08:30:00.000Z'],
    ['2030-03-31T00:00:00.000Z', '2030-04-30T00:00:00.000Z'],
    ['2030-12-31T23:59:59.000Z', '2031-01-31T23:59:59.000Z'],
  ])('%s → %s', (from, to) => {
    expect(addMonth(new Date(from)).toISOString()).toBe(to);
  });
});

describe('nextPeriod', () => {
  it('starts now when there is no premium', () => {
    expect(nextPeriod(null, NOW)).toEqual({
      start: NOW,
      end: new Date('2030-02-15T12:00:00Z'),
    });
    expect(
      nextPeriod(subscription({ currentPeriodEnd: later(-DAY) }), NOW).start,
    ).toEqual(NOW);
  });

  it('starts where the paid period ends, so no paid day is lost', () => {
    const end = later(30 * 60 * 1000);
    expect(nextPeriod(subscription({ currentPeriodEnd: end }), NOW)).toEqual({
      start: end,
      end: addMonth(end),
    });
  });
});

describe('periodPaidAt', () => {
  it('starts a new period without premium', () => {
    const expired = subscription({
      currentPeriodStart: later(-40 * DAY),
      currentPeriodEnd: later(-DAY),
    });
    expect(periodPaidAt(expired, NOW)).toEqual({
      start: NOW,
      end: addMonth(NOW),
      currentPeriodStart: NOW,
    });
    expect(periodPaidAt(null, NOW).currentPeriodStart).toEqual(NOW);
  });

  it('extends the running period', () => {
    const running = subscription();
    expect(periodPaidAt(running, NOW)).toEqual({
      start: running.currentPeriodEnd,
      end: addMonth(running.currentPeriodEnd),
      currentPeriodStart: running.currentPeriodStart,
    });
  });
});

describe('isRenewalDue', () => {
  it('charges an active subscription within the last hour of its period', () => {
    expect(
      isRenewalDue(subscription({ currentPeriodEnd: later(HOUR) }), NOW),
    ).toBe(true);
    expect(
      isRenewalDue(subscription({ currentPeriodEnd: later(-DAY) }), NOW),
    ).toBe(true);
  });

  it('waits until then', () => {
    expect(
      isRenewalDue(subscription({ currentPeriodEnd: later(HOUR + 1) }), NOW),
    ).toBe(false);
  });

  it('never charges a cancelled or expired subscription', () => {
    const end = later(HOUR / 2);
    expect(
      isRenewalDue(
        subscription({ currentPeriodEnd: end, cancelAtPeriodEnd: true }),
        NOW,
      ),
    ).toBe(false);
    expect(
      isRenewalDue(
        subscription({ currentPeriodEnd: end, status: 'EXPIRED' }),
        NOW,
      ),
    ).toBe(false);
  });
});

describe('hasRunOut', () => {
  it('ends a cancelled subscription once its period is over, not before', () => {
    expect(
      hasRunOut(
        subscription({ cancelAtPeriodEnd: true, currentPeriodEnd: NOW }),
        NOW,
      ),
    ).toBe(true);
    expect(
      hasRunOut(
        subscription({ cancelAtPeriodEnd: true, currentPeriodEnd: later(1) }),
        NOW,
      ),
    ).toBe(false);
    expect(hasRunOut(subscription({ currentPeriodEnd: NOW }), NOW)).toBe(false);
  });
});

describe('checkoutViolations', () => {
  it('lets someone without a renewing subscription buy', () => {
    expect(checkoutViolations(null, NOW)).toEqual([]);
    expect(
      checkoutViolations(
        subscription({ status: 'EXPIRED', currentPeriodEnd: later(-DAY) }),
        NOW,
      ),
    ).toEqual([]);
  });

  it('refuses a second subscription; a cancelled one is resumed instead', () => {
    expect(checkoutViolations(subscription(), NOW)).toEqual([
      'ALREADY_SUBSCRIBED',
    ]);
    expect(
      checkoutViolations(subscription({ cancelAtPeriodEnd: true }), NOW),
    ).toEqual(['ALREADY_SUBSCRIBED']);
  });

  // Review #310: the hourly job has not marked it expired yet, or a renewal
  // got stuck pending; premium does not run, so it can be bought.
  it('lets someone buy whose period ended while still marked active', () => {
    expect(
      checkoutViolations(
        subscription({ cancelAtPeriodEnd: true, currentPeriodEnd: NOW }),
        NOW,
      ),
    ).toEqual([]);
    expect(
      checkoutViolations(subscription({ currentPeriodEnd: later(-HOUR) }), NOW),
    ).toEqual([]);
  });
});

describe('accountViolations', () => {
  it('refuses a blocked, deleted or unknown account', () => {
    expect(accountViolations('ACTIVE')).toEqual([]);
    expect(accountViolations('RESTRICTED')).toEqual([]);
    expect(accountViolations('BLOCKED')).toEqual(['ACCOUNT_CLOSED']);
    expect(accountViolations('DELETED')).toEqual(['ACCOUNT_CLOSED']);
    expect(accountViolations(null)).toEqual(['ACCOUNT_CLOSED']);
  });
});

describe('cancelViolations', () => {
  it('cancels a running subscription once', () => {
    expect(cancelViolations(subscription(), NOW)).toEqual([]);
    expect(
      cancelViolations(subscription({ cancelAtPeriodEnd: true }), NOW),
    ).toEqual(['ALREADY_CANCELLED']);
  });

  it.each([
    ['none', null],
    ['an expired one', subscription({ status: 'EXPIRED' })],
    ['one past its period', subscription({ currentPeriodEnd: NOW })],
  ])('has nothing to cancel with %s', (_name, value) => {
    expect(cancelViolations(value, NOW)).toEqual(['NOT_SUBSCRIBED']);
  });
});

describe('resumeViolations', () => {
  it('takes a cancellation back while the period runs', () => {
    expect(
      resumeViolations(subscription({ cancelAtPeriodEnd: true }), NOW),
    ).toEqual([]);
  });

  it('refuses what is not cancelled or has run out', () => {
    expect(resumeViolations(subscription(), NOW)).toEqual(['NOT_CANCELLED']);
    expect(
      resumeViolations(
        subscription({ cancelAtPeriodEnd: true, currentPeriodEnd: NOW }),
        NOW,
      ),
    ).toEqual(['NOT_SUBSCRIBED']);
    expect(resumeViolations(null, NOW)).toEqual(['NOT_SUBSCRIBED']);
  });
});

describe('cardChangeViolations', () => {
  it('changes the card of a running subscription, cancelled or not', () => {
    expect(cardChangeViolations(subscription(), NOW)).toEqual([]);
    expect(
      cardChangeViolations(subscription({ cancelAtPeriodEnd: true }), NOW),
    ).toEqual([]);
  });

  it.each([
    ['none', null],
    ['after a failed renewal', subscription({ status: 'EXPIRED' })],
    ['one past its period', subscription({ currentPeriodEnd: NOW })],
  ])('has no card to change with %s', (_name, value) => {
    expect(cardChangeViolations(value, NOW)).toEqual(['NOT_SUBSCRIBED']);
  });
});

// #309, ADR-0042.
describe('isEndingNoticeDue', () => {
  const cancelled = (
    extra: Partial<Subscription> & { endingNoticeFor?: Date | null } = {},
  ): Subscription & { endingNoticeFor: Date | null } => ({
    ...subscription({
      cancelAtPeriodEnd: true,
      currentPeriodEnd: later(2 * DAY),
    }),
    endingNoticeFor: null,
    ...extra,
  });

  it('is due for a cancelled subscription ending within 3 days', () => {
    expect(isEndingNoticeDue(cancelled(), NOW)).toBe(true);
    expect(
      isEndingNoticeDue(cancelled({ currentPeriodEnd: later(3 * DAY) }), NOW),
    ).toBe(true);
  });

  it('waits while the end is further away', () => {
    expect(
      isEndingNoticeDue(
        cancelled({ currentPeriodEnd: later(3 * DAY + HOUR) }),
        NOW,
      ),
    ).toBe(false);
  });

  it('is told once per period end', () => {
    expect(
      isEndingNoticeDue(cancelled({ endingNoticeFor: later(2 * DAY) }), NOW),
    ).toBe(false);
    // An earlier period was told; this one was not.
    expect(
      isEndingNoticeDue(cancelled({ endingNoticeFor: later(-28 * DAY) }), NOW),
    ).toBe(true);
  });

  it('is not due for a renewing, expired or ended subscription', () => {
    expect(
      isEndingNoticeDue(cancelled({ cancelAtPeriodEnd: false }), NOW),
    ).toBe(false);
    expect(isEndingNoticeDue(cancelled({ status: 'EXPIRED' }), NOW)).toBe(
      false,
    );
    expect(
      isEndingNoticeDue(cancelled({ currentPeriodEnd: later(-HOUR) }), NOW),
    ).toBe(false);
  });
});

// #303, ADR-0041.
describe('teaserHiddenUntil', () => {
  it('shows the offer to someone who never closed it', () => {
    expect(teaserHiddenUntil(null, NOW)).toBeNull();
  });

  it('hides it for a week after it was closed', () => {
    const closed = new Date(NOW.getTime() - 1000);
    expect(teaserHiddenUntil(closed, NOW)).toEqual(
      new Date(closed.getTime() + PREMIUM_TEASER_SNOOZE_MS),
    );
  });

  it('shows it again exactly when the week is over', () => {
    const closed = new Date(NOW.getTime() - PREMIUM_TEASER_SNOOZE_MS);
    expect(teaserHiddenUntil(closed, NOW)).toBeNull();
  });
});
