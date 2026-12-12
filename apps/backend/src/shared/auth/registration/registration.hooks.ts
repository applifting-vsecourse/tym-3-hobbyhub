import {
  addOAuthServerContext,
  APIError,
  createAuthMiddleware,
  getOAuthState,
} from 'better-auth/api';
import { BetterAuthOptions } from 'better-auth/types';
import { googleAvatarAsDataUrl } from './google-avatar';
import { sealPendingGoogleUser } from './google-signup';
import {
  consentsAtSignUp,
  Gender,
  Language,
  ReadCurrentLegalVersions,
  RegistrationErrorCode,
  validateRegistration,
} from './registration';

const SIGN_UP_PATH = '/sign-up/email';
const SOCIAL_SIGN_IN_PATH = '/sign-in/social';
const OAUTH_CALLBACK_PREFIX = '/callback/';

/** Code on the return address when a Google account still has to sign up. */
export const GOOGLE_SIGNUP_REQUIRED = 'GOOGLE_SIGNUP_REQUIRED';

const UPDATE_USER_PATH = '/update-user';

export const REGISTRATION_MESSAGES: Record<RegistrationErrorCode, string> = {
  NICKNAME_TOO_SHORT: 'The nickname must be at least 3 characters long',
  NICKNAME_TOO_LONG: 'The nickname must be at most 30 characters long',
  NICKNAME_INVALID:
    'The nickname may contain only letters a-z, digits, "_" and "."',
  NICKNAME_RESERVED: 'The nickname contains a reserved word',
  INVALID_GENDER: 'Gender must be MALE or FEMALE',
  INVALID_BIRTH_YEAR:
    'Birth year must be a whole number from 1900 to the current year',
  UNDERAGE: 'You must be at least 18 years old to register',
  TERMS_NOT_ACCEPTED: 'You must accept the terms to register',
  ADULTHOOD_NOT_CONFIRMED: 'You must confirm you are at least 18 to register',
  INVALID_LANGUAGE: 'The language must be CS or EN',
};

/**
 * Validates the F-03.1 fields and the nickname before BetterAuth creates the
 * user and passes on only the checked values. The username plugin then
 * refuses a nickname someone has already (USERNAME_IS_ALREADY_TAKEN).
 */
export const registrationBeforeHook = createAuthMiddleware(async (ctx) => {
  if (ctx.path === SIGN_UP_PATH) {
    const result = validateRegistration(ctx.body ?? {}, new Date());
    if (!result.ok) {
      throw APIError.from('BAD_REQUEST', {
        code: result.code,
        message: REGISTRATION_MESSAGES[result.code],
      });
    }
    return {
      context: {
        body: {
          ...ctx.body,
          // #212: `name` is a copy of the nickname as typed; whatever the
          // client sent as the name is ignored (ADR-0025).
          name: result.username,
          username: result.username,
          displayUsername: result.username,
          gender: result.gender,
          birthYear: result.birthYear,
          preferredLanguage: result.preferredLanguage,
          // #365: a photo is never taken from the sign-up body, or the client
          // could point it at a foreign server that then sees every viewer.
          image: null,
        },
      },
    };
  }

  // The app signs in with Google only through the redirect. With an `idToken`
  // BetterAuth would create the account right in this request, bypassing the
  // registration step and its stored nickname, gender, year and consents.
  if (ctx.path === SOCIAL_SIGN_IN_PATH && ctx.body?.idToken) {
    throw APIError.from('BAD_REQUEST', {
      code: 'ID_TOKEN_NOT_SUPPORTED',
      message: 'Sign in with Google through the redirect',
    });
  }

  // Sign-up with Google: the same F-03.1 rules, checked before the user leaves
  // for Google. Only the checked values travel on, as server-trusted context
  // (the request's own `additionalData` is client-controlled).
  if (ctx.path === SOCIAL_SIGN_IN_PATH && ctx.body?.requestSignUp === true) {
    const result = validateRegistration(
      ctx.body.additionalData ?? {},
      new Date(),
    );
    if (!result.ok) {
      throw APIError.from('BAD_REQUEST', {
        code: result.code,
        message: REGISTRATION_MESSAGES[result.code],
      });
    }
    // The username plugin only guards its own sign-up route, so a nickname
    // that is taken is refused here, before the user leaves for Google.
    const taken = await ctx.context.adapter.findOne({
      model: 'user',
      where: [{ field: 'username', value: result.username.toLowerCase() }],
    });
    if (taken) {
      throw APIError.from('BAD_REQUEST', {
        code: 'USERNAME_IS_ALREADY_TAKEN',
        message: 'Username is already taken. Please try another.',
      });
    }
    await addOAuthServerContext({
      registration: {
        username: result.username,
        gender: result.gender,
        birthYear: result.birthYear,
        preferredLanguage: result.preferredLanguage,
      },
    });
    return;
  }

  // #212: the nickname is public, so it is no sign-in credential: only the
  // e-mail signs in.
  if (ctx.path === '/sign-in/username') {
    throw APIError.from('NOT_FOUND', {
      code: 'NOT_FOUND',
      message: 'Sign in with your e-mail',
    });
  }

  // #193: everything BetterAuth's generic update takes has its own route in
  // the app, which runs the app's rules: the nickname (30 days between
  // changes, the three columns together), the photo (a WebP data URL up to
  // 2 MB, never a link to someone else's server), gender and year of birth
  // (F-06.7) through PATCH /api/profile, the language through
  // PUT /api/profile/language (#262). So the generic update is refused
  // whole: a field added later cannot slip past the rules either.
  if (ctx.path === UPDATE_USER_PATH) {
    throw APIError.from('BAD_REQUEST', {
      code: 'FIELD_NOT_ALLOWED',
      message: 'The profile is changed through /api/profile',
    });
  }
});

/**
 * Records which terms the user agreed to and that they confirmed being 18+,
 * at the moment the account is created. The before hook has refused a
 * sign-up without either, so reaching this point means both were given.
 */
export const registrationDatabaseHooks = (
  currentLegalVersions: ReadCurrentLegalVersions,
): NonNullable<BetterAuthOptions['databaseHooks']> => {
  const hooks: NonNullable<BetterAuthOptions['databaseHooks']> = {
    user: {
      create: {
        before: async (user, ctx) => {
          if (ctx?.path === SIGN_UP_PATH) {
            return {
              data: {
                ...user,
                ...consentsAtSignUp(new Date(), await currentLegalVersions()),
              },
            };
          }
          if (ctx?.path?.startsWith(OAUTH_CALLBACK_PREFIX)) {
            // Google is set to create accounts only on an explicit sign-up, which
            // validated and stored these in the sign-in step; nothing else may
            // get here.
            const state = await getOAuthState();
            const registration = state?.serverContext?.registration as
              | {
                  username: string;
                  gender: Gender;
                  birthYear: number;
                  preferredLanguage: Language;
                }
              | undefined;
            if (!registration) {
              // A Google account with no account here, signing in. BetterAuth
              // puts the code and this message on the return address
              // (`error`, `error_description`): the message is a sealed token of
              // the Google user, which lets the sign-up page finish without a
              // second round trip to Google.
              const token = await sealPendingGoogleUser(
                ctx.context.secret,
                user,
                new Date(),
              );
              throw APIError.from('BAD_REQUEST', {
                code: token ? GOOGLE_SIGNUP_REQUIRED : 'EMAIL_NOT_VERIFIED',
                message: token ?? 'The Google e-mail is not verified',
              });
            }
            const { username, gender, birthYear, preferredLanguage } =
              registration;
            // The nickname was free when the user left for Google; someone may
            // have taken it since. BetterAuth turns an API error with a code
            // into `?error=<code>` on the return address.
            const taken = await ctx.context.adapter.findOne({
              model: 'user',
              where: [{ field: 'username', value: username.toLowerCase() }],
            });
            if (taken) {
              throw APIError.from('BAD_REQUEST', {
                code: 'USERNAME_IS_ALREADY_TAKEN',
                message: 'Username is already taken. Please try another.',
              });
            }
            return {
              data: {
                ...user,
                // The app keeps only its own pictures in `user.image`: the
                // Google photo is stored as a WebP data URL, not as a link.
                image: await googleAvatarAsDataUrl(user.image),
                // #212: the nickname the user typed, not the Google name, is the
                // public name (ADR-0025); `username` is its lower-cased form.
                name: username,
                username: username.toLowerCase(),
                displayUsername: username,
                gender,
                birthYear,
                // The language the sign-up form was shown in, as with e-mail.
                preferredLanguage,
                ...consentsAtSignUp(new Date(), await currentLegalVersions()),
              },
            };
          }
        },
      },
    },
  };
  return hooks;
};
