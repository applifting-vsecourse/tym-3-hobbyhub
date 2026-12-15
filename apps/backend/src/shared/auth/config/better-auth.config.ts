import {
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
} from '@/shared/auth/registration/nickname';
import { openAPI, username } from 'better-auth/plugins';
import { BetterAuthOptions } from 'better-auth/types';

export const betterAuthCoreConfig: BetterAuthOptions = {
  emailAndPassword: {
    enabled: true,
    // Checked by the server whatever the form says; the same limit as the
    // frontend's sign-up schema. Answers with PASSWORD_TOO_SHORT.
    minPasswordLength: 8,
    // The link from the e-mail works for an hour, once; setting a new
    // password signs the account out everywhere (the sign-in that follows is
    // the person's own).
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
  },
  user: {
    additionalFields: {
      // Required at sign-up by the registration hook, nullable in the
      // database for accounts created another way (later Google).
      // Never returned: they only feed aggregated statistics.
      gender: {
        type: 'string',
        required: false,
        input: true,
        returned: false,
      },
      // The year only, never the full date (ADR-0016).
      birthYear: {
        type: 'number',
        required: false,
        input: true,
        returned: false,
      },
      // Set by the registration database hook, not by the client.
      adulthoodConfirmedAt: {
        type: 'date',
        required: false,
        input: false,
        returned: false,
      },
      termsAcceptedAt: {
        type: 'date',
        required: false,
        input: false,
        returned: false,
      },
      termsVersion: {
        type: 'string',
        required: false,
        input: false,
        returned: false,
      },
      // The privacy policy shown at sign-up, at `termsAcceptedAt`.
      privacyVersion: {
        type: 'string',
        required: false,
        input: false,
        returned: false,
      },
      // CS or EN, checked by the registration hook. Returned with the
      // session, so the app speaks the account's language from the first
      // page after sign-in. Changed only through PUT /api/profile/language.
      preferredLanguage: {
        type: 'string',
        required: false,
        input: true,
        returned: true,
      },
    },
  },
  // Repeated failed sign-ins are cut off by the auth service itself.
  // Kept in the database so the count survives restarts and is shared
  // between instances; on in every environment, not only production.
  // The one place for the users' limits: the provider spreads this config
  // after its own options, so a `rateLimit` set there would be replaced
  // (#195, checked by better-auth.provider.spec.ts).
  rateLimit: {
    enabled: true,
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 15 * 60, max: 5 },
      // Against bulk account creation: every sign-up sends a verification
      // e-mail, which counts against the daily limit (EMAIL_DAILY_LIMIT).
      '/sign-up/email': { window: 60, max: 3 },
      // The once-a-minute wait is kept per address around the send
      // itself (verification/send-once-a-minute.ts); this is only the coarse
      // cap on top, per IP (or one shared bucket where no IP is known),
      // against mail bombing.
      '/send-verification-email': { window: 60, max: 30 },
      // Same idea for the reset e-mail (once a minute per address
      // around the send, coarse cap per IP here) and a cap on guessing tokens.
      '/request-password-reset': { window: 60, max: 30 },
      '/reset-password': { window: 15 * 60, max: 10 },
      // The forms ask while the nickname is typed (with a pause), so
      // there is room for a few dozen checks a minute per IP, not for walking
      // through every nickname.
      '/is-username-available': { window: 60, max: 60 },
    },
  },
  // The nickname (ADR-0025). The plugin keeps it lower-cased in
  // `username`, which is unique, and as typed in `displayUsername`; its default
  // pattern (a-z, 0-9, "_" and ".") is the one the app uses.
  plugins: [
    openAPI(),
    username({
      minUsernameLength: NICKNAME_MIN_LENGTH,
      maxUsernameLength: NICKNAME_MAX_LENGTH,
    }),
  ],
};
