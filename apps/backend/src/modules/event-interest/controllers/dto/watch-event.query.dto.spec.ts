import { eventInterestsValidationPipe } from '@/modules/event-interest/controllers/event-interests-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { WatchEventQueryDto } from './watch-event.query.dto';

const validate = (query: unknown): Promise<unknown> =>
  eventInterestsValidationPipe.transform(query, {
    type: 'query',
    metatype: WatchEventQueryDto,
  }) as Promise<unknown>;

describe('WatchEventQueryDto', () => {
  it.each([[{}], [{ insteadOf: 'e2' }]])('takes %j', async (query) => {
    await expect(validate(query)).resolves.toEqual(query);
  });

  it.each([
    [{ insteadOf: '' }],
    [{ insteadOf: ['e1', 'e2'] }],
    [{ insteadOf: 'x'.repeat(51) }],
  ])('refuses %j', async (query) => {
    await expect(validate(query)).rejects.toBeInstanceOf(BadRequestException);
  });
});
