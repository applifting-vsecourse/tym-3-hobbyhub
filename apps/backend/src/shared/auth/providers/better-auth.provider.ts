import {
  EMAIL_OUTBOX,
  EmailOutbox,
} from '@/core/email/outbox/email-outbox.interface';
import { renderEmail } from '@/core/email/render';
import {
  RESET_PASSWORD_SUBJECT,
  ResetPassword,
} from '@/core/email/templates/reset-password';
import {
  VERIFY_EMAIL_SUBJECT,
  VerifyEmail,
} from '@/core/email/templates/verify-email';
import { PrismaService } from '@/core/prisma/prisma.service';
import { LegalDocumentsService } from '@/modules/legal-document/services/legal-documents.service';
import { betterAuthCoreConfig } from '@/shared/auth/config/better-auth.config';
import { googleSignUp } from '@/shared/auth/registration/google-signup.plugin';
import { ReadCurrentLegalVersions } from '@/shared/auth/registration/registration';
import {
  registrationBeforeHook,
  registrationDatabaseHooks,
} from '@/shared/auth/registration/registration.hooks';
import { passwordResetCooldown } from '@/shared/auth/verification/password-reset-cooldown';
import { resendCooldown } from '@/shared/auth/verification/resend-cooldown';
import { sendOnceAMinute } from '@/shared/auth/verification/send-once-a-minute';
import { Config } from '@/shared/config/config.service';
import { Inject, Provider } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

const VERIFICATION_LINK_TTL_SECONDS = 24 * 60 * 60;

const createAuth = (
  prismaService: PrismaService,
  config: Config,
  emailOutbox: EmailOutbox,
  legalDocuments: LegalDocumentsService,
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
) => {
  // Read at the moment an account is created, so a new version applies from its
  // first day without a restart.
  const currentLegalVersions: ReadCurrentLegalVersions = () =>
    legalDocuments.getCurrentVersions();
  return betterAuth({
    // Without this better-auth can only guess its own URL from the request,
    // which breaks callbacks and links built outside a request (e.g. the seed).
    baseURL: config.backendUrl,
    database: prismaAdapter(prismaService, {
      provider: 'postgresql',
    }),
    trustedOrigins: config.frontendOrigins,
    // A password account whose e-mail was never verified must not be taken
    // over by whoever signs in with Google under that address.
    account: { accountLinking: { requireLocalEmailVerified: true } },
    // Google redirects to `${backendUrl}/api/auth/callback/google`. Off unless
    // both credentials are set, so the app still starts without them.
    socialProviders:
      config.googleClientId && config.googleClientSecret
        ? {
            google: {
              clientId: config.googleClientId,
              clientSecret: config.googleClientSecret,
              // An account is created only through the sign-up form (gender,
              // year of birth, 18+, terms): the database hook refuses a Google
              // user that did not come through it, see the hooks.
              // Always let the user pick the Google account; otherwise Google
              // silently signs in the one used last in this browser.
              prompt: 'select_account' as const,
            },
          }
        : {},
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        // F-03.2: once a minute per address, the registration's e-mail too.
        await sendOnceAMinute(resendCooldown, user.email, async () => {
          const html = await renderEmail(VerifyEmail, { url });
          await emailOutbox.enqueue([
            {
              kind: 'VERIFY_EMAIL',
              critical: true,
              recipientId: user.id,
              to: user.email,
              subject: VERIFY_EMAIL_SUBJECT,
              html,
            },
          ]);
        });
      },
      sendOnSignUp: true,
      // F-03.2: the link is valid for a day (BetterAuth's default is an hour).
      expiresIn: VERIFICATION_LINK_TTL_SECONDS,
    },
    hooks: {
      before: registrationBeforeHook,
    },
    databaseHooks: registrationDatabaseHooks(currentLegalVersions),
    // On in every environment, not just production (BetterAuth's default).
    // Sign-up gets a much tighter limit against bulk account creation.
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        '/sign-up/email': { window: 60, max: 3 },
      },
    },
    // If change (setup) affects database, must be in core config, in order to be able to run migrations
    ...betterAuthCoreConfig,
    // F-03.5. Merged into the core options, which the spread above would
    // otherwise replace.
    emailAndPassword: {
      enabled: true,
      ...betterAuthCoreConfig.emailAndPassword,
      sendResetPassword: async ({ user, token }) => {
        // Once a minute per address; a skipped send answers like a made one,
        // so the endpoint tells nobody whether an address has an account.
        await sendOnceAMinute(passwordResetCooldown, user.email, async () => {
          const url = `${config.frontendUrl}/${config.frontendResetPasswordUrl}?token=${encodeURIComponent(token)}`;
          const html = await renderEmail(ResetPassword, {
            username: user.name,
            url,
          });
          // F-09.5: through the outbox, critical: retried, and never held
          // back by the limits for the other e-mails (ADR-0018).
          await emailOutbox.enqueue([
            {
              kind: 'RESET_PASSWORD',
              critical: true,
              recipientId: user.id,
              to: user.email,
              subject: RESET_PASSWORD_SUBJECT,
              html,
            },
          ]);
        });
      },
    },
    plugins: [
      ...(betterAuthCoreConfig.plugins ?? []),
      googleSignUp(currentLegalVersions),
    ],
  });
};

export type BetterAuth = ReturnType<typeof createAuth>;

export const betterAuthProvider: Provider = {
  provide: 'BetterAuth',
  useFactory: (
    prismaService: PrismaService,
    config: Config,
    emailOutbox: EmailOutbox,
    legalDocuments: LegalDocumentsService,
  ) => createAuth(prismaService, config, emailOutbox, legalDocuments),
  inject: [PrismaService, Config, EMAIL_OUTBOX, LegalDocumentsService],
};

export const InjectBetterAuth = Inject('BetterAuth');
