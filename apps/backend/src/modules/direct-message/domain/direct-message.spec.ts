import {
  DIRECT_MESSAGE_WINDOW_MS,
  DIRECT_MESSAGES_PER_WINDOW,
  directMessageViolations,
  directMessageWindowStart,
  nextDirectMessageAllowedAt,
} from './direct-message';

describe('the limit of direct messages', () => {
  const now = new Date('2030-01-15T12:00:00Z');
  const secondsAgo = (seconds: number): Date =>
    new Date(now.getTime() - seconds * 1000);

  it('lets a message go under the limit', () => {
    expect(directMessageViolations(DIRECT_MESSAGES_PER_WINDOW - 1)).toEqual([]);
  });

  it('refuses the message past the limit', () => {
    expect(directMessageViolations(DIRECT_MESSAGES_PER_WINDOW)).toEqual([
      'MESSAGE_LIMIT_REACHED',
    ]);
  });

  it('counts the last minute', () => {
    expect(directMessageWindowStart(now)).toEqual(
      new Date(now.getTime() - DIRECT_MESSAGE_WINDOW_MS),
    );
  });

  it('has no next time while there is room', () => {
    const sent = Array.from(
      { length: DIRECT_MESSAGES_PER_WINDOW - 1 },
      (_, i) => secondsAgo(i),
    );
    expect(nextDirectMessageAllowedAt(sent)).toBeNull();
  });

  it('allows the next message once the oldest of a full window leaves it', () => {
    // Sent one per second, the oldest 29 s ago, in any order.
    const sent = Array.from({ length: DIRECT_MESSAGES_PER_WINDOW }, (_, i) =>
      secondsAgo(i),
    ).reverse();
    expect(nextDirectMessageAllowedAt(sent)).toEqual(
      new Date(secondsAgo(DIRECT_MESSAGES_PER_WINDOW - 1).getTime() + 60_000),
    );
  });
});
