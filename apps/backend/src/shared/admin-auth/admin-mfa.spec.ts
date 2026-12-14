// ADR-0046 (#70): the administrators' second factor, against a real
// PostgreSQL and BetterAuth's own endpoints. On request:
//   DB_TESTS=1 pnpm backend test admin-mfa
import 'dotenv/config';
import { createHmac } from 'node:crypto';
import { EmailOutbox } from '@/core/email/outbox/email-outbox.interface';
import { PrismaService } from '@/core/prisma/prisma.service';
import { AdministratorRepository } from '@/modules/administrator/repositories/administrator.repository';
import { AdministratorsService } from '@/modules/administrator/services/administrators.service';
import { AdminInvitations } from '@/shared/admin-auth/admin-invitations';
import { createAdministrator } from '@/shared/admin-auth/create-administrator';
import {
  ADMIN_AUTH_BASE_PATH,
  createAdminAuth,
} from '@/shared/admin-auth/providers/admin-auth.provider';
import { Config } from '@/shared/config/config.service';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

// RFC 6238 with the authenticator apps' defaults: SHA-1, 6 digits, 30 s.
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const fromBase32 = (text: string): Buffer => {
  let bits = '';
  for (const char of text.replace(/=+$/, '').toUpperCase()) {
    bits += BASE32.indexOf(char).toString(2).padStart(5, '0');
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => parseInt(byte, 2)));
};
const totpOf = (totpUri: string): string => {
  const secret = new URL(totpUri).searchParams.get('secret');
  if (!secret) throw new Error('No secret in the TOTP URI');
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 1000 / 30)));
  const hmac = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0xf;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
};

describeDb('administrator MFA', () => {
  const prisma = new PrismaService();
  const config = {
    backendUrl: 'http://localhost:3000',
    frontendUrl: 'http://localhost:5173',
  } as Config;
  const outbox: EmailOutbox = {
    enqueue: () => Promise.resolve(),
    withdraw: () => Promise.resolve(),
  };
  const adminAuth = createAdminAuth(prisma, config, outbox);
  const service = new AdministratorsService(
    new AdministratorRepository(prisma),
    new AdminInvitations(adminAuth, config, outbox),
  );
  const password = 'correct-horse-battery';
  const emails: string[] = [];

  // The sign-in is rate limited by IP, and the other suites sign in at the
  // same time: each test comes from an address of its own.
  let ip = '';
  const useNewIp = (): void => {
    ip = `10.70.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  };
  beforeEach(useNewIp);

  afterAll(async () => {
    await prisma.auditLogEntry.deleteMany({
      where: { admin: { email: { in: emails } } },
    });
    await prisma.administrator.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  const anAdministrator = async (): Promise<{ id: string; email: string }> => {
    const email = `admin-mfa-${Math.random().toString(36).slice(2)}@example.com`;
    emails.push(email);
    const { administrator } = await createAdministrator(adminAuth, {
      email,
      name: 'Správce',
      password,
    });
    return administrator;
  };

  const post = (
    path: string,
    body: unknown,
    cookie?: string,
  ): Promise<Response> =>
    adminAuth.handler(
      new Request(`${config.backendUrl}${ADMIN_AUTH_BASE_PATH}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: config.frontendUrl,
          'x-forwarded-for': ip,
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      }),
    );

  const cookieOf = (response: Response): string =>
    response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(';')[0])
      .join('; ');

  const sessionOf = (
    cookie: string,
  ): Promise<{ user: { twoFactorEnabled?: boolean | null } } | null> =>
    adminAuth.api.getSession({ headers: new Headers({ cookie }) });

  /** Signs in with the password and sets MFA up, as the setup page does. */
  const withMfa = async (
    email: string,
  ): Promise<{
    totpUri: string;
    backupCodes: string[];
  }> => {
    const cookie = cookieOf(await post('/sign-in/email', { email, password }));
    const enabled = await post('/two-factor/enable', { password }, cookie);
    const { totpURI, backupCodes } = (await enabled.json()) as {
      totpURI: string;
      backupCodes: string[];
    };
    const verified = await post(
      '/two-factor/verify-totp',
      { code: totpOf(totpURI) },
      cookie,
    );
    expect(verified.status).toBe(200);
    return { totpUri: totpURI, backupCodes };
  };

  it('signs in without MFA, then sets it up with the first code', async () => {
    const administrator = await anAdministrator();

    const signedIn = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });
    const cookie = cookieOf(signedIn);
    await expect(sessionOf(cookie)).resolves.toMatchObject({
      user: { twoFactorEnabled: false },
    });

    const enabled = await post('/two-factor/enable', { password }, cookie);
    expect(enabled.status).toBe(200);
    const { totpURI, backupCodes } = (await enabled.json()) as {
      totpURI: string;
      backupCodes: string[];
    };
    expect(new URL(totpURI).searchParams.get('issuer')).toBe(
      'HobbyHub Administrace',
    );
    expect(backupCodes).toHaveLength(10);
    // Not on until the first code confirms it.
    await expect(
      prisma.administrator.findUnique({
        where: { id: administrator.id },
        select: { twoFactorEnabled: true },
      }),
    ).resolves.toEqual({ twoFactorEnabled: false });

    const verified = await post(
      '/two-factor/verify-totp',
      { code: totpOf(totpURI) },
      cookie,
    );

    expect(verified.status).toBe(200);
    await expect(sessionOf(cookieOf(verified))).resolves.toMatchObject({
      user: { twoFactorEnabled: true },
    });
  });

  it('asks for the code after the password and opens a session only with it', async () => {
    const administrator = await anAdministrator();
    const { totpUri } = await withMfa(administrator.email);

    const signedIn = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });

    await expect(signedIn.clone().json()).resolves.toMatchObject({
      twoFactorRedirect: true,
    });
    const challenge = cookieOf(signedIn);
    await expect(sessionOf(challenge)).resolves.toBeNull();

    const wrong = await post(
      '/two-factor/verify-totp',
      { code: '000000' === totpOf(totpUri) ? '111111' : '000000' },
      challenge,
    );
    expect(wrong.status).toBe(401);

    const verified = await post(
      '/two-factor/verify-totp',
      { code: totpOf(totpUri) },
      challenge,
    );
    expect(verified.status).toBe(200);
    await expect(sessionOf(cookieOf(verified))).resolves.toMatchObject({
      user: { twoFactorEnabled: true },
    });
  });

  it('takes a backup code once', async () => {
    const administrator = await anAdministrator();
    const { backupCodes } = await withMfa(administrator.email);
    const [code] = backupCodes;

    const first = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });
    expect(
      (await post('/two-factor/verify-backup-code', { code }, cookieOf(first)))
        .status,
    ).toBe(200);

    const second = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });
    expect(
      (await post('/two-factor/verify-backup-code', { code }, cookieOf(second)))
        .status,
    ).toBe(401);
  });

  it.each(['/two-factor/verify-totp', '/two-factor/verify-backup-code'])(
    'refuses to trust the device on %s, so the next sign-in asks again',
    async (path) => {
      const administrator = await anAdministrator();
      const { totpUri, backupCodes } = await withMfa(administrator.email);
      const signIn = { email: administrator.email, password };
      const challenge = cookieOf(await post('/sign-in/email', signIn));
      const code = path.endsWith('totp') ? totpOf(totpUri) : backupCodes[0];

      const trusted = await post(path, { code, trustDevice: true }, challenge);

      expect(trusted.status).toBe(400);
      await expect(trusted.clone().json()).resolves.toMatchObject({
        code: 'TRUSTED_DEVICE_NOT_SUPPORTED',
      });
      expect(trusted.headers.getSetCookie()).toEqual([]);
      // The refusal spent neither the challenge nor the backup code.
      expect((await post(path, { code }, challenge)).status).toBe(200);
    },
  );

  it('does not run out of correct codes when colleagues share an IP', async () => {
    const administrator = await anAdministrator();
    const { totpUri } = await withMfa(administrator.email);
    const challenge = cookieOf(
      await post('/sign-in/email', { email: administrator.email, password }),
    );
    const session = cookieOf(
      await post(
        '/two-factor/verify-totp',
        { code: totpOf(totpUri) },
        challenge,
      ),
    );

    for (let attempt = 0; attempt < 15; attempt++) {
      const verified = await post(
        '/two-factor/verify-totp',
        { code: totpOf(totpUri) },
        session,
      );
      expect(verified.status).toBe(200);
    }
  });

  it('locks the administrator after 10 wrong codes, whatever the IP', async () => {
    const administrator = await anAdministrator();
    const { totpUri } = await withMfa(administrator.email);
    const challenge = async (): Promise<string> => {
      useNewIp();
      return cookieOf(
        await post('/sign-in/email', { email: administrator.email, password }),
      );
    };

    // The plugin takes 5 codes per sign-in.
    for (let signIn = 0; signIn < 2; signIn++) {
      const cookie = await challenge();
      for (let attempt = 0; attempt < 5; attempt++) {
        const wrong = await post(
          '/two-factor/verify-totp',
          { code: 'wrong!' },
          cookie,
        );
        expect(wrong.status).toBe(401);
      }
    }

    const locked = await post(
      '/two-factor/verify-totp',
      { code: totpOf(totpUri) },
      await challenge(),
    );
    expect(locked.status).toBe(429);
    await expect(locked.json()).resolves.toMatchObject({
      code: 'ACCOUNT_TEMPORARILY_LOCKED',
    });
  });

  it('never lets the administrator turn MFA off', async () => {
    const administrator = await anAdministrator();
    const { totpUri } = await withMfa(administrator.email);
    const signedIn = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });
    const cookie = cookieOf(
      await post(
        '/two-factor/verify-totp',
        { code: totpOf(totpUri) },
        cookieOf(signedIn),
      ),
    );

    const disabled = await post('/two-factor/disable', { password }, cookie);

    expect(disabled.status).toBe(404);
    await expect(sessionOf(cookie)).resolves.toMatchObject({
      user: { twoFactorEnabled: true },
    });
  });

  it('a colleague resets it: signed out, set up again at the next sign-in, logged', async () => {
    const colleague = await anAdministrator();
    const administrator = await anAdministrator();
    const { totpUri } = await withMfa(administrator.email);
    const signedIn = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });
    const cookie = cookieOf(
      await post(
        '/two-factor/verify-totp',
        { code: totpOf(totpUri) },
        cookieOf(signedIn),
      ),
    );

    await expect(
      service.resetMfa({ ...colleague, name: 'Kolega' }, administrator.id),
    ).resolves.toMatchObject({ mfaEnabled: false });

    await expect(sessionOf(cookie)).resolves.toBeNull();
    const again = await post('/sign-in/email', {
      email: administrator.email,
      password,
    });
    expect(again.status).toBe(200);
    await expect(sessionOf(cookieOf(again))).resolves.toMatchObject({
      user: { twoFactorEnabled: false },
    });
    await expect(
      prisma.adminTwoFactor.count({ where: { userId: administrator.id } }),
    ).resolves.toBe(0);
    await expect(
      prisma.auditLogEntry.findMany({
        where: { targetType: 'ADMINISTRATOR', targetId: administrator.id },
        select: { adminId: true, action: true },
      }),
    ).resolves.toEqual([
      { adminId: colleague.id, action: 'ADMINISTRATOR_MFA_RESET' },
    ]);
  });
});
