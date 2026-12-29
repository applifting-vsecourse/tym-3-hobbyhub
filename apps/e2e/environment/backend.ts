// Playwright's web server: the temporary database and the real backend on it.
// The database lives exactly as long as this process.
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { BACKEND_ROOT, environment } from './config.ts';
import { createDatabase, dropDatabase } from './database.ts';
import { deleteMailOfRun } from './mailpit.ts';
import { run } from './run.ts';

const SCHEMA = path.join(BACKEND_ROOT, 'prisma/schema.prisma');
const PRISMA_CLIENT = path.join(BACKEND_ROOT, 'src/generated/prisma/client.ts');

const buildBackend = async (): Promise<void> => {
  // Only when out of date: the client lies in `src`, where writing it would
  // restart a development server that is watching.
  const isClientCurrent =
    existsSync(PRISMA_CLIENT) &&
    statSync(PRISMA_CLIENT).mtimeMs >= statSync(SCHEMA).mtimeMs;
  if (!isClientCurrent) {
    await run('pnpm', ['exec', 'prisma', 'generate'], { cwd: BACKEND_ROOT });
  }
  // Into `dist`; the development server has its own `dist-dev`.
  await run('pnpm', ['exec', 'nest', 'build'], { cwd: BACKEND_ROOT });
};

// Everything is said here, nothing is taken from apps/backend/.env: a key of a
// real payment or mail service there must not reach a test.
const backendEnv = {
  PATH: process.env.PATH,
  // `development` is what allows Mailpit's self-signed certificate.
  NODE_ENV: 'development',
  DATABASE_URL: environment.database.url,
  PORT: String(environment.backend.port),
  BACKEND_URL: environment.backend.url,
  FRONTEND_URL: environment.frontend.url,
  FRONTEND_EXTRA_ORIGINS: '',
  BETTER_AUTH_SECRET: 'e2e-only-secret-of-a-temporary-database',
  SUPERADMIN_EMAIL: 'admin@e2e.example.com',
  SUPERADMIN_PASSWORD: 'e2e-admin-password',
  // No Google and no Stripe: the sign-in is by e-mail, the payment goes through the app's mock gateway.
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  STRIPE_SECRET_KEY: '',
  // Every e-mail ends in Mailpit.
  RESEND_API_KEY: '',
  SMTP_HOST: environment.mailpit.host,
  SMTP_PORT: String(environment.mailpit.smtpPort),
  SMTP_SECURE: 'false',
  SMTP_USERNAME: 'hobbyhub',
  SMTP_PASSWORD: 'mailpit',
  SMTP_FROM: 'HobbyHub E2E <noreply@e2e.example.com>',
  SMTP_ALLOW_SELF_SIGNED: 'true',
  EMAIL_POLL_INTERVAL_MS: '500',
  // The daily limit protects a real provider; a run with many repeats must not run out of it.
  EMAIL_DAILY_LIMIT: '100000',
};

let backend: ReturnType<typeof spawn> | undefined;
let isStopping = false;

const stop = async (exitCode: number): Promise<void> => {
  if (isStopping) return;
  isStopping = true;
  if (backend && backend.exitCode === null && backend.signalCode === null) {
    const exited = new Promise((resolve) => backend?.once('exit', resolve));
    backend.kill('SIGTERM');
    await exited;
  }
  await dropDatabase().catch((error: unknown) => {
    console.error(error);
    exitCode = 1;
  });
  await deleteMailOfRun().catch(() => {
    // An inbox that is gone has no mail of ours either.
  });
  process.exit(exitCode);
};

process.once('SIGTERM', () => void stop(0));
process.once('SIGINT', () => void stop(0));

try {
  await buildBackend();
  await createDatabase(BACKEND_ROOT);
  if (!isStopping) {
    backend = spawn('node', ['--enable-source-maps', 'dist/main'], {
      cwd: BACKEND_ROOT,
      env: backendEnv,
      stdio: 'inherit',
    });
    backend.once('exit', (code) => void stop(code ?? 1));
  }
} catch (error) {
  console.error(error);
  await stop(1);
}
