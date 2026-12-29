import { HealthRepository } from '@/modules/welcome/repositories/health.repository';
import { apiError } from '@/shared/http/api-error';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';

// A database that is out of reach may leave the query hanging instead of
// failing it; whoever watches the backend needs an answer either way.
export const DATABASE_TIMEOUT_MS = 3000;

const errorMessageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly repository: HealthRepository) {}

  /** Throws 503 when the backend cannot do its work: no database, no work. */
  async check(): Promise<void> {
    let timeout: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.repository.pingDatabase(),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error(`no answer in ${DATABASE_TIMEOUT_MS} ms`)),
            DATABASE_TIMEOUT_MS,
          );
        }),
      ]);
    } catch (error) {
      // The endpoint is public: why it failed stays in the log.
      this.logger.error(`Database check failed: ${errorMessageOf(error)}`);
      throw apiError(HttpStatus.SERVICE_UNAVAILABLE, ['DATABASE_UNAVAILABLE'], {
        message: 'The database does not answer',
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}
