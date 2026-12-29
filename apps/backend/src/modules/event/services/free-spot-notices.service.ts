import { FreeSpotNoticeRepository } from '@/modules/event/repositories/free-spot-notice.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

/**
 * Tells the people without premium about a freed seat once the head start of
 * the others is over. A poller like the one of the reminders (ADR-0021): every
 * minute, and right on start for what fell due while the backend was down.
 */
@Injectable()
export class FreeSpotNoticesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(FreeSpotNoticesService.name);
  // The scheduler starts a pass every minute whether the last one ended or not.
  private running = false;

  constructor(
    private readonly repository: FreeSpotNoticeRepository,
    private readonly events: EventsService,
  ) {}

  onApplicationBootstrap(): void {
    void this.tick();
  }

  // Its own method without parameters: cron calls it with an argument of its
  // own, which `tick` would take for `now`.
  @Cron(CronExpression.EVERY_MINUTE, { name: 'free-spot-notices' })
  async onSchedule(): Promise<void> {
    await this.tick();
  }

  // One pass. Public so the tests drive it; never throws, the next pass goes on
  // with what is left.
  async tick(now: Date = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      let notice = await this.repository.takeNextDue(now);
      while (notice) {
        await this.events.notifyWaitingWatchers(notice, now);
        notice = await this.repository.takeNextDue(now);
      }
    } catch (error) {
      this.logger.error(
        'Free seat notice pass failed',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.running = false;
    }
  }
}
