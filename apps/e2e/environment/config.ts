import { randomBytes } from 'node:crypto';
import path from 'node:path';

const E2E_ROOT = path.resolve(import.meta.dirname, '..');
export const BACKEND_ROOT = path.resolve(E2E_ROOT, '../backend');
export const FRONTEND_ROOT = path.resolve(E2E_ROOT, '../frontend');
export const FRONTEND_BUILD = path.join(E2E_ROOT, '.app/frontend');

export const DATABASE_PREFIX = 'hobbyhub_e2e_';

// The config is read again by every worker and by both servers. They all
// inherit the environment of the first process, so they agree on one run.
const runId =
  (process.env.E2E_RUN_ID ??= `${Date.now()}_${randomBytes(3).toString('hex')}`);

// The defaults are the containers of apps/backend/docker-compose.yml.
const databaseServer = new URL(
  process.env.E2E_DATABASE_SERVER_URL ??
    'postgresql://quacker:quacker@localhost:5433/postgres',
);

const databaseName = `${DATABASE_PREFIX}${runId}`;
const databaseUrl = new URL(databaseServer);
databaseUrl.pathname = `/${databaseName}`;

const port = (name: string, fallback: number): number =>
  Number(process.env[name] ?? fallback);

// Beside the development servers (3050, 4050), never instead of them.
const frontendPort = port('E2E_FRONTEND_PORT', 3150);
const backendPort = port('E2E_BACKEND_PORT', 4150);

export const environment = {
  runId,
  database: {
    serverUrl: databaseServer.href,
    name: databaseName,
    url: databaseUrl.href,
  },
  frontend: {
    port: frontendPort,
    url: `http://localhost:${frontendPort}`,
  },
  backend: {
    port: backendPort,
    url: `http://localhost:${backendPort}`,
  },
  mailpit: {
    // Never configurable to another host: the e-mails of a run stay on this machine.
    host: 'localhost',
    smtpPort: port('E2E_MAILPIT_SMTP_PORT', 1025),
    url: `http://localhost:${port('E2E_MAILPIT_HTTP_PORT', 8025)}`,
  },
} as const;
