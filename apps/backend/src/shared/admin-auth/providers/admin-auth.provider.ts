import {
  EMAIL_OUTBOX,
  EmailOutbox,
} from '@/core/email/outbox/email-outbox.interface';
import { PrismaService } from '@/core/prisma/prisma.service';
import { ADMIN_PASSWORD_MIN_LENGTH } from '@/shared/admin-auth/domain/administrator';
import {
  ADMIN_RESET_PASSWORD_TTL_SECONDS,
  adminSetPasswordUrl,
  enqueueAdminPasswordEmail,
} from '@/shared/admin-auth/password-links';
import { ResendCooldown } from '@/shared/auth/verification/resend-cooldown';
import { sendOnceAMinute } from '@/shared/auth/verification/send-once-a-minute';
import { Config } from '@/shared/config/config.service';
import { Inject, Provider } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { twoFactor } from 'better-auth/plugins';
// The `twoFactor` plugin's endpoints carry zod schemas in their types; the
// exported `createAdminAuth` can name them only through this direct import.
import type {} from 'zod/v4/core';

export const ADMIN_AUTH_BASE_PATH = '/api/admin-auth';

// ADR-0046: what the authenticator app shows next to the codes.
export const ADMIN_TOTP_ISSUER = 'HobbyHub Administrace';

// Like the users' cooldown, counted apart from it: the reset e-mail is
// critical and skips the per-recipient cap (ADR-0018), so without this only
// the per-IP cap would stop a flood to one administrator's address.
const adminPasswordResetCooldown = new ResendCooldown();

// ADR-0046: the code is asked for at every sign-in. The plugin has no option
// to turn trusted devices off: whoever sends `trustDevice` would get a cookie
// that skips the code for 30 days.
const refuseTrustedDevice = createAuthMiddleware((ctx) => {
  const body = ctx.body as { trustDevice?: unknown } | undefined;
  if (body?.trustDevice) {
    throw APIError.from('BAD_REQUEST', {
      code: 'TRUSTED_DEVICE_NOT_SUPPORTED',
      message: 'The code is required at every sign-in',
    });
  }
  return Promise.resolve();
});

// ADR-0010: the administrator's sign-in, a second BetterAuth instance on
// its own tables, cookie and path. Nothing here touches `User`: an admin
// session never opens the users' endpoints, a user session never opens the
// administration. MFA (ADR-0046) is the `twoFactor` plugin: a TOTP app
// and backup codes, set up at the first sign-in (`AdministratorGuard` lets
// nobody without it further).
//
// `emailOutbox` is missing only where nothing is e-mailed (`admin:create`).
export const createAdminAuth = (
  prismaService: PrismaService,
  config: Config,
  emailOutbox?: EmailOutbox,
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
) => {
  // ADR-0024: a deactivated administrator neither signs in nor gets a link.
  const isDeactivated = async (administratorId: string): Promise<boolean> => {
    const administrator = await prismaService.administrator.findUnique({
      where: { id: administratorId },
      select: { deactivatedAt: true },
    });
    return !administrator || administrator.deactivatedAt !== null;
  };

  return betterAuth({
    appName: 'HobbyHub Administrace',
    baseURL: config.backendUrl,
    basePath: ADMIN_AUTH_BASE_PATH,
    database: prismaAdapter(prismaService, { provider: 'postgresql' }),
    // Prisma client delegates, see `schema.prisma`.
    user: { modelName: 'administrator' },
    session: { modelName: 'adminSession' },
    account: { modelName: 'adminAccount' },
    verification: { modelName: 'adminVerification' },
    trustedOrigins: [config.frontendUrl],
    // ADR-0046: an administrator never turns MFA off themselves; a colleague
    // or `admin:reset-mfa` resets it. No e-mail or SMS codes either.
    disabledPaths: [
      '/two-factor/disable',
      '/two-factor/send-otp',
      '/two-factor/verify-otp',
    ],
    plugins: [
      twoFactor({
        issuer: ADMIN_TOTP_ISSUER,
        // Prisma client delegate, see `schema.prisma`.
        twoFactorTable: 'adminTwoFactor',
        backupCodeOptions: { amount: 10, storeBackupCodes: 'encrypted' },
      }),
    ],
    emailAndPassword: {
      enabled: true,
      // Administrators come from the seed and `admin:create`, never sign up.
      disableSignUp: true,
      minPasswordLength: ADMIN_PASSWORD_MIN_LENGTH,
      // ADR-0024, "Zapomenuté heslo": an hour, like the users' link. The
      // invitation issues the same token for 72 hours itself.
      resetPasswordTokenExpiresIn: ADMIN_RESET_PASSWORD_TTL_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) => {
        // Answers the same either way, so nobody learns whether the address
        // belongs to an administrator, or to a deactivated one.
        if (await isDeactivated(user.id)) return;
        if (!emailOutbox) throw new Error('No e-mail outbox to send through');
        // Once a minute per address; a skipped send answers like a made one.
        await sendOnceAMinute(adminPasswordResetCooldown, user.email, () =>
          enqueueAdminPasswordEmail(
            emailOutbox,
            'reset',
            user,
            adminSetPasswordUrl(config, token),
          ),
        );
      },
    },
    hooks: {
      before: refuseTrustedDevice,
    },
    databaseHooks: {
      session: {
        create: {
          // The same answer as a wrong password: the sign-in form tells
          // nobody that the account exists but was taken away.
          before: async (session) => {
            if (await isDeactivated(session.userId)) {
              throw APIError.from('UNAUTHORIZED', {
                code: 'INVALID_EMAIL_OR_PASSWORD',
                message: 'Invalid email or password',
              });
            }
          },
        },
      },
    },
    advanced: {
      cookiePrefix: 'hobbyhub-admin',
    },
    // The users' sign-in limit, in a table of its own: the limiter keys on IP
    // and path, and the paths are the same as the users'.
    rateLimit: {
      enabled: true,
      storage: 'database',
      modelName: 'adminRateLimit',
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 15 * 60, max: 5 },
        // Like the users' caps.
        '/request-password-reset': { window: 60, max: 30 },
        '/reset-password': { window: 15 * 60, max: 10 },
        // ADR-0046: guessing is stopped by the plugin's lock, 10 wrong codes
        // per administrator. These count correct codes too and colleagues in
        // one office share the IP, so they only hold back a flood.
        '/two-factor/verify-totp': { window: 15 * 60, max: 50 },
        '/two-factor/verify-backup-code': { window: 15 * 60, max: 50 },
        // Takes the password and has no lock of its own, so it stays strict.
        '/two-factor/enable': { window: 15 * 60, max: 10 },
      },
    },
  });
};

export type AdminAuth = ReturnType<typeof createAdminAuth>;

export const ADMIN_AUTH = 'AdminAuth';

export const adminAuthProvider: Provider = {
  provide: ADMIN_AUTH,
  useFactory: (
    prismaService: PrismaService,
    config: Config,
    emailOutbox?: EmailOutbox,
  ) => createAdminAuth(prismaService, config, emailOutbox),
  // The app's global MailModule or the seed's immediate outbox provides it.
  inject: [PrismaService, Config, { token: EMAIL_OUTBOX, optional: true }],
};

export const InjectAdminAuth = Inject(ADMIN_AUTH);
