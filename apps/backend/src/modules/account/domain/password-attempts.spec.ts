import {
  PASSWORD_ATTEMPTS_MAX,
  PASSWORD_ATTEMPTS_WINDOW_MS,
  PasswordAttempts,
} from './password-attempts';

describe('PasswordAttempts', () => {
  it('locks an account after the last allowed wrong password', () => {
    const attempts = new PasswordAttempts();
    for (let i = 0; i < PASSWORD_ATTEMPTS_MAX - 1; i++) {
      attempts.recordFailure('u1', 1000);
    }
    expect(attempts.isLocked('u1', 1000)).toBe(false);
    attempts.recordFailure('u1', 1000);
    expect(attempts.isLocked('u1', 1000)).toBe(true);
    expect(attempts.isLocked('u2', 1000)).toBe(false);
  });

  it('lets the account try again once the window has passed', () => {
    const attempts = new PasswordAttempts();
    for (let i = 0; i < PASSWORD_ATTEMPTS_MAX; i++) {
      attempts.recordFailure('u1', 1000);
    }
    expect(attempts.isLocked('u1', 1000 + PASSWORD_ATTEMPTS_WINDOW_MS)).toBe(
      false,
    );
  });

  it('counts a reserved try at once, and gives it back when the password was right', () => {
    const attempts = new PasswordAttempts();
    const reservations: number[] = [];
    for (let i = 0; i < PASSWORD_ATTEMPTS_MAX; i++) {
      reservations.push(attempts.reserve('u1', 1000 + i));
    }
    expect(attempts.isLocked('u1', 1000)).toBe(true);
    attempts.release('u1', reservations[0]);
    expect(attempts.isLocked('u1', 1000)).toBe(false);
  });
});
