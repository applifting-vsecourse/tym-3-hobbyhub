import { HealthRepository } from '@/modules/welcome/repositories/health.repository';
import { Logger } from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { DATABASE_TIMEOUT_MS, HealthService } from './health.service';

describe('HealthService', () => {
  const repository = mock<HealthRepository>();
  const service = new HealthService(repository);
  let log: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => {
    log.mockRestore();
    jest.useRealTimers();
  });

  const unavailable = {
    response: { statusCode: 503, code: 'DATABASE_UNAVAILABLE' },
  };

  it('passes when the database answers', async () => {
    repository.pingDatabase.mockResolvedValue();

    await expect(service.check()).resolves.toBeUndefined();
  });

  it('is 503 when the database is down, and keeps the reason in the log', async () => {
    repository.pingDatabase.mockRejectedValue(new Error('ECONNREFUSED db'));

    const check = service.check();

    await expect(check).rejects.toMatchObject(unavailable);
    await expect(check).rejects.not.toMatchObject({
      message: expect.stringContaining('ECONNREFUSED') as string,
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('ECONNREFUSED'));
  });

  it('is 503 when the database never answers', async () => {
    jest.useFakeTimers();
    repository.pingDatabase.mockReturnValue(new Promise(() => undefined));

    const check = expect(service.check()).rejects.toMatchObject(unavailable);
    await jest.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);

    await check;
  });
});
