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
import { Identity } from '@/shared/auth/domain/identity';
import {
  BetterAuth,
  InjectBetterAuth,
} from '@/shared/auth/providers/better-auth.provider';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import { strToU8, zipSync } from 'fflate';

export type DeletionCheck = {
  method: DeletionConfirmationMethod;
  blockers: DeletionBlocker[];
};

const badRequest = (violations: string[]): BadRequestException =>
  new BadRequestException({
    statusCode: 400,
    error: 'Bad Request',
    message: violations,
    violations,
  });

// #307, ADR-0036: the owner downloads their data and deletes their account.
// Both act on the session's user only.
@Injectable()
export class AccountService {
  constructor(
    private readonly repository: AccountRepository,
    @InjectBetterAuth private readonly betterAuth: BetterAuth,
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
    const [hasPassword, events, groups] = await Promise.all([
      this.repository.hasPassword(user.id),
      this.repository.organizedEvents(user.id),
      this.repository.ownedGroups(user.id),
    ]);
    return {
      method: hasPassword ? 'PASSWORD' : 'CONFIRMATION_WORD',
      blockers: deletionBlockersOf(events, groups, now),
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

    const [events, groups] = await Promise.all([
      this.repository.organizedEvents(user.id),
      this.repository.ownedGroups(user.id),
    ]);
    const blockers = deletionBlockersOf(events, groups, now);
    if (blockers.length > 0) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        message: 'The only organizer of something still running',
        blockers,
      });
    }
    await this.repository.deleteAccount(
      user.id,
      deletionPlanOf(events, groups),
    );
  }

  // BetterAuth checks the password against the session's own account.
  private async verifyPassword(
    userId: string,
    password: string,
    headers: IncomingHttpHeaders,
  ): Promise<void> {
    if (this.passwordAttempts.isLocked(userId)) {
      throw new HttpException(
        {
          statusCode: 429,
          error: 'Too Many Requests',
          message: 'Too many wrong passwords, try again later',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    try {
      await this.betterAuth.api.verifyPassword({
        body: { password },
        headers: fromNodeHeaders(headers),
      });
    } catch {
      this.passwordAttempts.recordFailure(userId);
      throw badRequest(['WRONG_PASSWORD']);
    }
  }
}
