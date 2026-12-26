import { IncomingHttpHeaders } from 'http';
import {
  DeletionBlocker,
  deletionBlockersOf,
  DeletionConfirmation,
  DeletionConfirmationMethod,
  deletionConfirmationViolations,
  deletionPlanOf,
} from '@/modules/account/domain/account';
import { accountExportFiles } from '@/modules/account/domain/account-export';
import { PasswordAttempts } from '@/modules/account/domain/password-attempts';
import { AccountRepository } from '@/modules/account/repositories/account.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import {
  BetterAuth,
  InjectBetterAuth,
} from '@/shared/auth/providers/better-auth.provider';
import { apiError } from '@/shared/http/api-error';
import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { APIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import { strToU8, zipSync } from 'fflate';

export type DeletionCheck = {
  method: DeletionConfirmationMethod;
  blockers: DeletionBlocker[];
};

const badRequest = (violations: string[]): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations);

// ADR-0036: the owner downloads their data and deletes their account.
// Both act on the session's user only.
@Injectable()
export class AccountService {
  constructor(
    private readonly repository: AccountRepository,
    @InjectBetterAuth private readonly betterAuth: BetterAuth,
    private readonly eventsService: EventsService,
  ) {}

  private readonly passwordAttempts = new PasswordAttempts();

  /** The ZIP with one CSV per area (profile, groups, events, texts). */
  async exportZip(user: Identity): Promise<Uint8Array> {
    const data = await this.repository.exportOf(user.id);
    if (!data) throw new NotFoundException('User not found');
    const files = accountExportFiles(data);
    return zipSync(
      Object.fromEntries(
        Object.entries(files).map(([name, content]) => [
          name,
          strToU8(content),
        ]),
      ),
    );
  }

  /** How the deletion is confirmed, and what stops it now. */
  async deletionCheck(
    user: Identity,
    now = new Date(),
  ): Promise<DeletionCheck> {
    const [hasPassword, events, groups, openPayments] = await Promise.all([
      this.repository.hasPassword(user.id),
      this.repository.organizedEvents(user.id),
      this.repository.ownedGroups(user.id),
      this.repository.openPayments(user.id, now),
    ]);
    return {
      method: hasPassword ? 'PASSWORD' : 'CONFIRMATION_WORD',
      blockers: deletionBlockersOf(events, groups, now, openPayments),
    };
  }

  /**
   * Deletes the account at once and for good. Refused with 409 and the list
   * while the person is the only organizer of something still running; with
   * 400 when the password or the confirmation word is wrong.
   */
  async deleteAccount(
    user: Identity,
    confirmation: DeletionConfirmation,
    headers: IncomingHttpHeaders,
    now = new Date(),
  ): Promise<void> {
    const hasPassword = await this.repository.hasPassword(user.id);
    const method: DeletionConfirmationMethod = hasPassword
      ? 'PASSWORD'
      : 'CONFIRMATION_WORD';
    const violations = deletionConfirmationViolations(method, confirmation);
    if (violations.length > 0) throw badRequest(violations);
    if (method === 'PASSWORD') {
      await this.verifyPassword(user.id, confirmation.password ?? '', headers);
    }

    // ADR-0051: read before the seats go with the account. A seat taken
    // meanwhile stays unpromoted until the next change of that event's seats.
    const seatEventIds = await this.repository.upcomingSeatEventIds(
      user.id,
      now,
    );
    // What blocks the deletion is read again inside its transaction, so it is
    // the state that is deleted that decides (a draft published meanwhile,
    // a co-organizer gone).
    const blockers = await this.repository.deleteAccount(
      user.id,
      (facts) => {
        const found = deletionBlockersOf(
          facts.events,
          facts.groups,
          now,
          facts.openPayments,
        );
        return found.length > 0
          ? { blockers: found }
          : { plan: deletionPlanOf(facts.events, facts.groups) };
      },
      now,
    );
    if (blockers.length > 0) {
      throw apiError(HttpStatus.CONFLICT, ['DELETION_BLOCKED'], {
        message:
          'The only organizer of something still running, or a payment not settled',
        details: { blockers },
      });
    }
    for (const eventId of seatEventIds) {
      await this.eventsService.fillFreedSpots(eventId, null, null, now);
    }
  }

  // BetterAuth checks the password against the session's own account.
  private async verifyPassword(
    userId: string,
    password: string,
    headers: IncomingHttpHeaders,
  ): Promise<void> {
    if (this.passwordAttempts.isLocked(userId)) {
      throw apiError(HttpStatus.TOO_MANY_REQUESTS, ['TOO_MANY_ATTEMPTS'], {
        message: 'Too many wrong passwords, try again later',
      });
    }
    // The try is counted before it is checked, so tries sent at once cannot all
    // get past the lock; a right password gives it back.
    const reservation = this.passwordAttempts.reserve(userId);
    try {
      await this.betterAuth.api.verifyPassword({
        body: { password },
        headers: fromNodeHeaders(headers),
      });
      this.passwordAttempts.release(userId, reservation);
    } catch (error) {
      // Only a wrong password is the person's try; a database that is down or
      // a session that has expired is not, and must not lock them out.
      if (error instanceof APIError && error.statusCode === 400) {
        throw badRequest(['WRONG_PASSWORD']);
      }
      this.passwordAttempts.release(userId, reservation);
      // Not a Nest exception, so it would be a 500: a session that has expired
      // is a 401, and the page asks to sign in again.
      if (error instanceof APIError) {
        throw new HttpException(error.body ?? error.message, error.statusCode);
      }
      throw error;
    }
  }
}
