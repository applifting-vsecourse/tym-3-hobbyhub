// The application of the HTTP tests must leave alone the rows that are not the
// test's. On request: DB_TESTS=1 pnpm backend test http-test-app
import 'dotenv/config';
import { EmailDeliveryWorker } from '@/core/email/outbox/email-delivery.worker';
import { EventRemindersService } from '@/modules/event/services/event-reminders.service';
import { FreeSpotNoticesService } from '@/modules/event/services/free-spot-notices.service';
import { RatingPromptsService } from '@/modules/rating/services/rating-prompts.service';
import { SubscriptionRenewalsService } from '@/modules/subscription/services/subscription-renewals.service';
import { SchedulerRegistry } from '@nestjs/schedule';
import { createHttpTestApp, HttpTestApp } from './http-test-app';

// React Email imports dynamically, which jest cannot.
jest.mock('@/core/email/render', () => ({
  renderEmail: (): Promise<string> => Promise.resolve(''),
}));

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('the application of the HTTP tests', () => {
  // Replaced, not only watched: should a job start after all, this test must
  // not be what runs it over the developer's data.
  const starts = [
    EmailDeliveryWorker,
    EventRemindersService,
    FreeSpotNoticesService,
    RatingPromptsService,
    SubscriptionRenewalsService,
  ].map((job) =>
    jest
      .spyOn(
        job.prototype as { onApplicationBootstrap: () => unknown },
        'onApplicationBootstrap',
      )
      .mockReturnValue(undefined),
  );
  let t: HttpTestApp;

  beforeAll(async () => {
    t = await createHttpTestApp();
  }, 60_000);

  afterAll(async () => {
    await t.close();
    jest.restoreAllMocks();
  });

  it('starts no background job', () => {
    for (const start of starts) expect(start).not.toHaveBeenCalled();
  });

  it('schedules none for later', () => {
    const scheduler = t.app.get(SchedulerRegistry, { strict: false });
    expect([...scheduler.getCronJobs().keys()]).toEqual([]);
    expect(scheduler.getIntervals()).toEqual([]);
    expect(scheduler.getTimeouts()).toEqual([]);
  });
});
