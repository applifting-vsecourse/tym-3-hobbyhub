import { ApplicationFacts } from '@/modules/participation-request/domain/participation-request';
import {
  applicationStatusOf,
  canBoost,
  needsPeople,
  upcomingStatusOf,
} from './my-events';

const facts = (override: Partial<ApplicationFacts>): ApplicationFacts => ({
  eventStatus: 'PUBLISHED',
  seat: null,
  requests: [],
  ...override,
});

describe('applicationStatusOf', () => {
  it.each<[Partial<ApplicationFacts>, string]>([
    [{ requests: ['PENDING'] }, 'PENDING'],
    [{ seat: 'APPROVED', requests: ['APPROVED'] }, 'APPROVED'],
    [{ requests: ['REJECTED'] }, 'REJECTED'],
    [{ requests: ['WITHDRAWN'] }, 'WITHDRAWN'],
    [{ seat: 'CANCELLED', requests: ['APPROVED'] }, 'WITHDRAWN'],
    // Closed by a block; the event is still on.
    [{ requests: ['CLOSED'] }, 'WITHDRAWN'],
    [{ requests: ['APPROVED'] }, 'APPROVED'],
    // ADR-0051: approved on a full event, waiting for a seat.
    [{ seat: 'WAITLISTED', requests: ['APPROVED'] }, 'SUBSTITUTE'],
  ])('maps %j to %s', (override, expected) => {
    expect(applicationStatusOf(facts(override))).toBe(expected);
  });

  it('tells a cancelled event over a seat, a waiting request or a closed one', () => {
    const overrides: Partial<ApplicationFacts>[] = [
      { seat: 'APPROVED' },
      { seat: 'WAITLISTED', requests: ['APPROVED'] },
      { requests: ['PENDING'] },
      { requests: ['CLOSED'] },
    ];
    for (const override of overrides) {
      expect(
        applicationStatusOf(facts({ eventStatus: 'CANCELLED', ...override })),
      ).toBe('EVENT_CANCELLED');
    }
  });

  it('keeps the outcome of someone who had left or been rejected before the cancellation', () => {
    expect(
      applicationStatusOf(
        facts({ eventStatus: 'CANCELLED', requests: ['REJECTED'] }),
      ),
    ).toBe('REJECTED');
    expect(
      applicationStatusOf(
        facts({ eventStatus: 'CANCELLED', seat: 'CANCELLED' }),
      ),
    ).toBe('WITHDRAWN');
  });

  it('shows a rejection of a new request after an earlier sign-off as rejected', () => {
    expect(
      applicationStatusOf(
        facts({ seat: 'CANCELLED', requests: ['APPROVED', 'REJECTED'] }),
      ),
    ).toBe('REJECTED');
  });

  it('prefers a new waiting request over an old sign-off', () => {
    expect(
      applicationStatusOf(
        facts({ seat: 'CANCELLED', requests: ['APPROVED', 'PENDING'] }),
      ),
    ).toBe('PENDING');
  });

  it('shows nothing without an application', () => {
    expect(applicationStatusOf(facts({}))).toBeNull();
  });
});

describe('upcomingStatusOf', () => {
  it.each(['APPROVED', 'SUBSTITUTE', 'PENDING'] as const)(
    'keeps %s, which still waits for something',
    (status) => {
      expect(upcomingStatusOf(status)).toBe(status);
    },
  );

  it.each(['REJECTED', 'WITHDRAWN', 'EVENT_CANCELLED', null] as const)(
    'has no place for %s',
    (status) => {
      expect(upcomingStatusOf(status)).toBeNull();
    },
  );
});

describe('needsPeople', () => {
  const now = new Date('2030-01-01T12:00:00Z');
  const event = {
    startAt: new Date('2030-01-04T12:00:00Z'),
    isHidden: false,
    takenCount: 3,
    minParticipants: 5,
  };

  it('tells the host from three days before the start', () => {
    expect(needsPeople(event, now)).toBe(true);
    expect(needsPeople(event, new Date(now.getTime() - 1))).toBe(false);
  });

  it.each([
    ['the minimum is met', { takenCount: 5 }],
    ['the event has started', { startAt: now }],
    ['an administrator hid the event', { isHidden: true }],
  ])('says nothing once %s', (_, change) => {
    expect(needsPeople({ ...event, ...change }, now)).toBe(false);
  });
});

// The same events the public list shows, and only their main organizer.
describe('canBoost', () => {
  const now = new Date('2030-01-01T12:00:00Z');
  const event = {
    organizerId: 'me',
    visibility: 'PUBLIC' as const,
    isHidden: false,
    startAt: new Date('2030-01-02T12:00:00Z'),
  };

  it('lets the main organizer get a public event noticed', () => {
    expect(canBoost(event, 'me', now)).toBe(true);
  });

  it.each([
    ['a co-organizer', { organizerId: 'other' }],
    ['a private event', { visibility: 'PRIVATE' as const }],
    ['an event of a group only', { visibility: 'GROUP_ONLY' as const }],
    ['an event an administrator hid', { isHidden: true }],
    ['an event that has started', { startAt: now }],
  ])('leaves out %s', (_, change) => {
    expect(canBoost({ ...event, ...change }, 'me', now)).toBe(false);
  });
});
