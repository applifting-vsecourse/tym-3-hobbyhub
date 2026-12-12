import { addOAuthServerContext, getOAuthState } from 'better-auth/api';
import { googleAvatarAsDataUrl } from './google-avatar';
import {
  registrationBeforeHook,
  registrationDatabaseHooks,
} from './registration.hooks';

jest.mock('./google-avatar', () => ({ googleAvatarAsDataUrl: jest.fn() }));
// The token itself is tested with google-signup; here only that one is issued.
jest.mock('./google-signup', () => ({
  sealPendingGoogleUser: jest.fn(
    (_secret: string, u: { email: string; emailVerified?: boolean }) =>
      Promise.resolve(u.emailVerified === true ? `token-for-${u.email}` : null),
  ),
}));

// better-auth ships ES modules, which Jest does not load: stand in for the few
// pieces the hooks use.
jest.mock('better-auth/api', () => ({
  APIError: {
    from: (_status: string, body: unknown): Error =>
      Object.assign(new Error(), { body }),
  },
  createAuthMiddleware: (handler: unknown): unknown => handler,
  addOAuthServerContext: jest.fn(),
  getOAuthState: jest.fn(),
}));

const legalVersions = { termsVersion: '2026-12', privacyVersion: '2027-01' };
const createBefore = registrationDatabaseHooks(() =>
  Promise.resolve(legalVersions),
).user!.create!.before!;
const user = {
  name: 'Jana Nováková',
  email: 'jana@example.com',
  image: 'https://lh3.googleusercontent.com/a/photo',
  emailVerified: true,
} as never;
const adapter = (
  taken: boolean,
): { context: { secret: string; adapter: { findOne: jest.Mock } } } => ({
  context: {
    secret: 'secret',
    adapter: {
      findOne: jest.fn().mockResolvedValue(taken ? { id: 'u1' } : null),
    },
  },
});

describe('registrationDatabaseHooks (Google sign-up)', () => {
  beforeEach(() => {
    jest.mocked(getOAuthState).mockReset();
    jest.mocked(googleAvatarAsDataUrl).mockReset();
  });

  it('creates the account with the checked gender, year and consents', async () => {
    jest.mocked(getOAuthState).mockResolvedValue({
      serverContext: {
        registration: {
          username: 'Jana.N',
          gender: 'FEMALE',
          birthYear: 1990,
          preferredLanguage: 'EN',
        },
      },
    } as never);

    jest
      .mocked(googleAvatarAsDataUrl)
      .mockResolvedValue('data:image/webp;base64,AAAA');

    const result = (await createBefore(user, {
      path: '/callback/google',
      ...adapter(false),
    } as never)) as { data: Record<string, unknown> };

    expect(result.data).toMatchObject({
      name: 'Jana.N',
      username: 'jana.n',
      displayUsername: 'Jana.N',
      gender: 'FEMALE',
      birthYear: 1990,
      preferredLanguage: 'EN',
      image: 'data:image/webp;base64,AAAA',
      ...legalVersions,
    });
    expect(result.data.termsAcceptedAt).toBeInstanceOf(Date);
    expect(result.data.adulthoodConfirmedAt).toBeInstanceOf(Date);
  });

  it('sends an account made without the sign-up form to it, with a sealed Google user', async () => {
    jest.mocked(getOAuthState).mockResolvedValue({} as never);

    await expect(
      createBefore(user, {
        path: '/callback/google',
        ...adapter(false),
      } as never),
    ).rejects.toMatchObject({
      // The message is the token the sign-up page finishes the sign-up with.
      body: {
        code: 'GOOGLE_SIGNUP_REQUIRED',
        message: 'token-for-jana@example.com',
      },
    });
  });

  it('does not make an account for a Google e-mail that is not verified', async () => {
    jest.mocked(getOAuthState).mockResolvedValue({} as never);

    await expect(
      createBefore(
        { ...(user as object), emailVerified: false } as never,
        { path: '/callback/google', ...adapter(false) } as never,
      ),
    ).rejects.toMatchObject({ body: { code: 'EMAIL_NOT_VERIFIED' } });
  });

  it('refuses a nickname taken while the user was at Google', async () => {
    jest.mocked(getOAuthState).mockResolvedValue({
      serverContext: {
        registration: {
          username: 'Jana.N',
          gender: 'FEMALE',
          birthYear: 1990,
          preferredLanguage: 'EN',
        },
      },
    } as never);

    await expect(
      createBefore(user, {
        path: '/callback/google',
        ...adapter(true),
      } as never),
    ).rejects.toMatchObject({ body: { code: 'USERNAME_IS_ALREADY_TAKEN' } });
  });

  it('records the versions of both documents at an e-mail sign-up (#2)', async () => {
    const result = (await createBefore(user, {
      path: '/sign-up/email',
    } as never)) as { data: Record<string, unknown> };

    expect(result.data).toMatchObject(legalVersions);
    expect(result.data.termsAcceptedAt).toBeInstanceOf(Date);
  });

  it('leaves other paths alone', async () => {
    await expect(
      createBefore(user, { path: '/other' } as never),
    ).resolves.toBeUndefined();
  });
});

describe('registrationBeforeHook (sign-in with Google)', () => {
  const run = registrationBeforeHook as unknown as (
    ctx: unknown,
  ) => Promise<unknown>;
  const additionalData = {
    username: 'Jana.N',
    gender: 'FEMALE',
    birthYear: 1990,
    preferredLanguage: 'EN',
    termsAccepted: true,
    adulthoodConfirmed: true,
  };

  beforeEach(() => jest.mocked(addOAuthServerContext).mockReset());

  it('refuses a sign-in with an ID token, which would skip the registration', async () => {
    await expect(
      run({
        path: '/sign-in/social',
        body: {
          provider: 'google',
          idToken: { token: 'x' },
          requestSignUp: true,
          additionalData,
        },
        ...adapter(false),
      }),
    ).rejects.toMatchObject({ body: { code: 'ID_TOKEN_NOT_SUPPORTED' } });
  });

  it('refuses invalid registration data before leaving for Google', async () => {
    await expect(
      run({
        path: '/sign-in/social',
        body: { provider: 'google', requestSignUp: true, additionalData: {} },
        ...adapter(false),
      }),
    ).rejects.toMatchObject({
      body: expect.objectContaining({ code: expect.any(String) }),
    });
  });

  it('refuses a nickname that is already taken', async () => {
    await expect(
      run({
        path: '/sign-in/social',
        body: { provider: 'google', requestSignUp: true, additionalData },
        ...adapter(true),
      }),
    ).rejects.toMatchObject({ body: { code: 'USERNAME_IS_ALREADY_TAKEN' } });
    expect(addOAuthServerContext).not.toHaveBeenCalled();
  });

  it('passes only the checked values on as server context', async () => {
    await run({
      path: '/sign-in/social',
      body: { provider: 'google', requestSignUp: true, additionalData },
      ...adapter(false),
    });
    expect(addOAuthServerContext).toHaveBeenCalledWith({
      registration: {
        username: 'Jana.N',
        gender: 'FEMALE',
        birthYear: 1990,
        preferredLanguage: 'EN',
      },
    });
  });
});

// #193: the generic update would skip the profile's rules, e.g. set the photo
// to a link to someone else's server (a tracking pixel for every viewer).
describe('registrationBeforeHook (update-user)', () => {
  const run = registrationBeforeHook as unknown as (
    ctx: unknown,
  ) => Promise<unknown>;

  it.each([
    ['the photo', { image: 'https://tracker.example/pixel.png' }],
    ['the name', { name: 'x'.repeat(10_000) }],
    ['the gender', { gender: 'MALE' }],
    ['the language', { preferredLanguage: 'EN' }],
    ['a field added later', { somethingNew: true }],
    ['an empty update', {}],
  ])('refuses changing %s', async (_name, body) => {
    await expect(
      run({ path: '/update-user', body, ...adapter(false) }),
    ).rejects.toMatchObject({ body: { code: 'FIELD_NOT_ALLOWED' } });
  });

  it('leaves the other account routes alone', async () => {
    await expect(
      run({
        path: '/change-password',
        body: { currentPassword: 'a', newPassword: 'b' },
        ...adapter(false),
      }),
    ).resolves.toBeUndefined();
  });
});

// #365: the sign-up body goes on to BetterAuth as it came, so a photo set by
// the client would become a link to someone else's server.
describe('registrationBeforeHook (sign-up)', () => {
  const run = registrationBeforeHook as unknown as (
    ctx: unknown,
  ) => Promise<{ context: { body: Record<string, unknown> } }>;

  it('creates the account without a photo, whatever the client sent', async () => {
    const result = await run({
      path: '/sign-up/email',
      body: {
        email: 'jana@example.com',
        password: 'secret-password',
        username: 'Jana.N',
        gender: 'FEMALE',
        birthYear: 1990,
        termsAccepted: true,
        adulthoodConfirmed: true,
        image: 'https://tracker.example/pixel.png',
      },
      ...adapter(false),
    });
    expect(result.context.body.image).toBeNull();
    expect(result.context.body.email).toBe('jana@example.com');
  });
});
