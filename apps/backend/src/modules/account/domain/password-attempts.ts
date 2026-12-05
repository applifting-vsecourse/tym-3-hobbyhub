// #307: the deletion asks for the password, so a stolen session must not turn
// it into a way of guessing the password. The same limit as the sign-in
// (better-auth.config.ts): 5 wrong tries per 15 minutes, here per account.
// In memory: one backend instance, and a restart only gives a few more tries.

export const PASSWORD_ATTEMPTS_MAX = 5;
export const PASSWORD_ATTEMPTS_WINDOW_MS = 15 * 60 * 1000;

export class PasswordAttempts {
  private readonly failures = new Map<string, number[]>();

  /** Whether the account has used up its tries for now. */
  isLocked(userId: string, now: number = Date.now()): boolean {
    return this.recent(userId, now).length >= PASSWORD_ATTEMPTS_MAX;
  }

  recordFailure(userId: string, now: number = Date.now()): void {
    this.failures.set(userId, [...this.recent(userId, now), now]);
  }

  /**
   * Counts a try before it is checked, so tries sent at once cannot all pass
   * `isLocked` while the first is still being checked. Returns what to give
   * back to `release` when the password turns out to be right.
   */
  reserve(userId: string, now: number = Date.now()): number {
    this.recordFailure(userId, now);
    return now;
  }

  /** Takes a reserved try back: the password was right, or the check itself failed. */
  release(userId: string, reservation: number): void {
    const tries = this.failures.get(userId) ?? [];
    const index = tries.indexOf(reservation);
    if (index === -1) return;
    this.failures.set(userId, [
      ...tries.slice(0, index),
      ...tries.slice(index + 1),
    ]);
  }

  private recent(userId: string, now: number): number[] {
    const recent = (this.failures.get(userId) ?? []).filter(
      (at) => now - at < PASSWORD_ATTEMPTS_WINDOW_MS,
    );
    if (recent.length === 0) this.failures.delete(userId);
    return recent;
  }
}
