import { Client } from 'pg';
import { DATABASE_PREFIX, environment } from './config.ts';
import { run } from './run.ts';

const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

const onServer = async (
  work: (client: Client) => Promise<void>,
): Promise<void> => {
  const client = new Client({
    connectionString: environment.database.serverUrl,
  });
  try {
    await client.connect();
  } catch (error) {
    throw new Error(
      'PostgreSQL is not reachable. Start it with `pnpm backend docker:up:wait`.',
      { cause: error },
    );
  }
  try {
    await work(client);
  } finally {
    await client.end();
  }
};

const drop = async (client: Client, name: string): Promise<void> => {
  // The prefix is what keeps a wrong name from ever reaching the development database.
  if (!name.startsWith(DATABASE_PREFIX)) {
    throw new Error(`Refusing to drop the database ${name}`);
  }
  await client.query(
    `DROP DATABASE IF EXISTS ${client.escapeIdentifier(name)} WITH (FORCE)`,
  );
};

/** What a killed run (SIGKILL, a power cut) could not remove itself. */
const dropStale = async (client: Client): Promise<void> => {
  const { rows } = await client.query<{ datname: string }>(
    'SELECT datname FROM pg_database WHERE starts_with(datname, $1)',
    [DATABASE_PREFIX],
  );
  for (const { datname } of rows) {
    const createdAt = Number.parseInt(
      datname.slice(DATABASE_PREFIX.length),
      10,
    );
    if (Date.now() - createdAt > STALE_AFTER_MS) await drop(client, datname);
  }
};

/**
 * A new database with every migration applied. The migrations carry the
 * reference data (activities, levels, reasons, legal documents) too.
 */
export const createDatabase = async (backendRoot: string): Promise<void> => {
  await onServer(async (client) => {
    await dropStale(client);
    await client.query(
      `CREATE DATABASE ${client.escapeIdentifier(environment.database.name)}`,
    );
  });
  await run('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: backendRoot,
    env: { ...process.env, DATABASE_URL: environment.database.url },
  });
};

export const dropDatabase = (): Promise<void> =>
  onServer((client) => drop(client, environment.database.name));
