import {
  EventStatistics,
  eventStatisticsOf,
  statisticsDayOf,
} from '@/modules/event/domain/event-statistics';
import { EventStatisticsRepository } from '@/modules/event/repositories/event-statistics.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import { premiumRequiredException } from '@/shared/premium/premium-required.exception';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { Injectable } from '@nestjs/common';

// How much interest an event drew: the opens of its detail are counted for
// every event, so the numbers are there the moment its organizer gets premium,
// and only the main organizer with premium reads them.
@Injectable()
export class EventStatisticsService {
  constructor(
    private readonly repository: EventStatisticsRepository,
    private readonly events: EventsService,
    private readonly premium: PremiumStatus,
    private readonly blocks: UserBlockVisibility,
  ) {}

  // The same 404 as the detail for an event the viewer may not see.
  async countView(
    eventId: string,
    viewer: Identity | undefined,
    invite: string | undefined,
    now: Date = new Date(),
  ): Promise<void> {
    if (await this.events.isViewCounted(eventId, viewer, invite, now)) {
      await this.repository.addView(eventId, statisticsDayOf(now));
    }
  }

  async getStatistics(
    user: Identity,
    eventId: string,
    now: Date = new Date(),
  ): Promise<EventStatistics> {
    const event = await this.events.getEventOfMainOrganizer(user, eventId);
    if (!(await this.premium.isPremium(user.id, now))) {
      throw premiumRequiredException('the statistics of an event');
    }
    const [dayViews, seats] = await Promise.all([
      this.repository.getDayViews(eventId),
      // The people the participants page leaves out for the organizer too.
      this.blocks
        .hiddenFor(user.id)
        .then((hidden) => this.repository.getSeatCounts(eventId, hidden)),
    ]);
    return eventStatisticsOf(dayViews, seats, { endAt: event.endAt, now });
  }
}
