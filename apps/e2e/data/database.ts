import { Pool } from 'pg';
import { environment } from '../environment/config.ts';

/**
 * The few things the API cannot do for a test. The only place that knows
 * names of tables; everything else is prepared through `Api`.
 */
export class Database {
  private readonly pool = new Pool({
    connectionString: environment.database.url,
    max: 1,
  });

  /** Instead of opening the link from the e-mail, which has its own test. */
  async verifyEmailOf(userId: string): Promise<void> {
    await this.pool.query(
      'UPDATE "user" SET "emailVerified" = true WHERE "id" = $1',
      [userId],
    );
  }

  /** Removes whatever the people made or were told in a test, whichever way it was made. */
  async removeScenariosOf(userIds: string[]): Promise<void> {
    const statements = [
      'DELETE FROM "event" WHERE "organizerId" = ANY($1)',
      `DELETE FROM "group" WHERE "id" IN (
         SELECT "groupId" FROM "group_membership" WHERE "userId" = ANY($1) AND "role" = 'OWNER')`,
      'DELETE FROM "conversation" WHERE "userAId" = ANY($1) OR "userBId" = ANY($1)',
      'DELETE FROM "friendship" WHERE "userAId" = ANY($1) OR "userBId" = ANY($1)',
      'DELETE FROM "friend_request" WHERE "senderId" = ANY($1) OR "recipientId" = ANY($1)',
      'DELETE FROM "notification" WHERE "recipientId" = ANY($1)',
    ];
    for (const statement of statements) {
      await this.pool.query(statement, [userIds]);
    }
  }

  async removeAccounts(userIds: string[]): Promise<void> {
    await this.pool.query('DELETE FROM "user" WHERE "id" = ANY($1)', [userIds]);
  }

  close(): Promise<void> {
    return this.pool.end();
  }
}
