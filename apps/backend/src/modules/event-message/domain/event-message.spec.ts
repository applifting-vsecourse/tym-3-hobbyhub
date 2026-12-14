import {
  EVENT_MESSAGE_WINDOW_MS,
  EVENT_MESSAGES_PER_WINDOW,
  eventMessageViolations,
  messageRecipients,
  messageWindowStart,
  nextMessageAllowedAt,
  remainingMessages,
} from './event-message';

const now = new Date('2030-01-10T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const hoursAgo = (hours: number): Date =>
  new Date(now.getTime() - hours * HOUR);

const anEvent = {
  status: 'PUBLISHED' as const,
  isHidden: false,
  endAt: new Date('2030-01-11T20:00:00Z'),
};
const facts = { recipientCount: 3, sentInWindow: 0 };

describe('eventMessageViolations', () => {
  it('lets a published event with participants write', () => {
    expect(eventMessageViolations(anEvent, facts, now)).toEqual([]);
  });

  it('says only that a draft is not published', () => {
    expect(
      eventMessageViolations(
        { ...anEvent, status: 'DRAFT' },
        { recipientCount: 0, sentInWindow: 9 },
        now,
      ),
    ).toEqual(['EVENT_NOT_PUBLISHED']);
  });

  it('says only that a cancelled event is cancelled', () => {
    expect(
      eventMessageViolations(
        { ...anEvent, status: 'CANCELLED' },
        { recipientCount: 0, sentInWindow: 9 },
        now,
      ),
    ).toEqual(['EVENT_CANCELLED']);
  });

  it.each(['FINISHED', 'NOT_HELD'] as const)(
    'refuses an event that is %s',
    (status) => {
      expect(
        eventMessageViolations({ ...anEvent, status }, facts, now),
      ).toEqual(['EVENT_FINISHED']);
    },
  );

  it('refuses a published event once it has ended', () => {
    expect(
      eventMessageViolations({ ...anEvent, endAt: now }, facts, now),
    ).toEqual(['EVENT_FINISHED']);
  });

  it('lets a running event write until its end', () => {
    expect(
      eventMessageViolations(
        { ...anEvent, endAt: new Date(now.getTime() + 1) },
        facts,
        now,
      ),
    ).toEqual([]);
  });

  it('refuses an event an administrator hid', () => {
    expect(
      eventMessageViolations({ ...anEvent, isHidden: true }, facts, now),
    ).toEqual(['EVENT_HIDDEN']);
  });

  it('refuses when there is nobody to write to', () => {
    expect(
      eventMessageViolations(
        anEvent,
        { recipientCount: 0, sentInWindow: 0 },
        now,
      ),
    ).toEqual(['NO_RECIPIENTS']);
  });

  it('refuses the message over the limit, not the last one under it', () => {
    expect(
      eventMessageViolations(
        anEvent,
        { recipientCount: 3, sentInWindow: EVENT_MESSAGES_PER_WINDOW - 1 },
        now,
      ),
    ).toEqual([]);
    expect(
      eventMessageViolations(
        anEvent,
        { recipientCount: 3, sentInWindow: EVENT_MESSAGES_PER_WINDOW },
        now,
      ),
    ).toEqual(['LIMIT_REACHED']);
  });

  it('says every reason at once', () => {
    expect(
      eventMessageViolations(
        { ...anEvent, isHidden: true, endAt: hoursAgo(1) },
        { recipientCount: 0, sentInWindow: EVENT_MESSAGES_PER_WINDOW },
        now,
      ),
    ).toEqual([
      'EVENT_FINISHED',
      'EVENT_HIDDEN',
      'NO_RECIPIENTS',
      'LIMIT_REACHED',
    ]);
  });
});

describe('the limit', () => {
  it('is five messages in 24 hours, as the story proposes', () => {
    expect(EVENT_MESSAGES_PER_WINDOW).toBe(5);
    expect(EVENT_MESSAGE_WINDOW_MS).toBe(24 * HOUR);
    expect(messageWindowStart(now)).toEqual(hoursAgo(24));
  });

  it('counts what is left, never below zero', () => {
    expect(remainingMessages(0)).toBe(5);
    expect(remainingMessages(4)).toBe(1);
    expect(remainingMessages(7)).toBe(0);
  });

  it('has no next time while a message is left', () => {
    expect(nextMessageAllowedAt([hoursAgo(1), hoursAgo(2)])).toBeNull();
  });

  it('opens again 24 hours after the oldest message of a full window', () => {
    const sent = [
      hoursAgo(1),
      hoursAgo(20),
      hoursAgo(3),
      hoursAgo(2),
      hoursAgo(4),
    ];

    expect(nextMessageAllowedAt(sent)).toEqual(
      new Date(hoursAgo(20).getTime() + 24 * HOUR),
    );
  });

  it('waits for the message whose leaving brings the count under the limit', () => {
    // Six in the window (two organizers at once before the lock): one leaving
    // is not enough.
    const sent = [1, 2, 3, 4, 5, 6].map(hoursAgo);

    expect(nextMessageAllowedAt(sent)).toEqual(
      new Date(hoursAgo(5).getTime() + 24 * HOUR),
    );
  });
});

describe('messageRecipients', () => {
  const allowed = ['p1', 'p2', 'p3'];

  it('is everyone allowed when nobody is picked', () => {
    expect(messageRecipients(allowed)).toEqual({
      ok: true,
      recipientIds: allowed,
    });
  });

  it('is the people picked, each once', () => {
    expect(messageRecipients(allowed, ['p3', 'p1', 'p3'])).toEqual({
      ok: true,
      recipientIds: ['p3', 'p1'],
    });
  });

  it('refuses anyone who is not allowed', () => {
    expect(messageRecipients(allowed, ['p1', 'stranger'])).toEqual({
      ok: false,
      violation: 'RECIPIENT_NOT_PARTICIPANT',
    });
  });
});
