import { Event } from '@/modules/event/domain/event';
import { EventStatisticsRepository } from '@/modules/event/repositories/event-statistics.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { EventStatisticsService } from './event-statistics.service';

const organizer = { id: 'u1' } as Identity;
const now = new Date('2030-01-20T12:00:00Z');

describe('EventStatisticsService', () => {
  let repository: MockProxy<EventStatisticsRepository>;
  let events: MockProxy<EventsService>;
  let premium: MockProxy<PremiumStatus>;
  let blocks: MockProxy<UserBlockVisibility>;
  let service: EventStatisticsService;

  beforeEach(() => {
    repository = mock<EventStatisticsRepository>();
    repository.getDayViews.mockResolvedValue([{ day: '2030-01-20', views: 3 }]);
    repository.getSeatCounts.mockResolvedValue({
      requested: 2,
      approved: 1,
      cancelled: 0,
    });
    events = mock<EventsService>();
    events.getEventOfMainOrganizer.mockResolvedValue({
      id: 'e1',
      endAt: new Date('2030-01-25T20:00:00Z'),
    } as Event);
    premium = mock<PremiumStatus>();
    premium.isPremium.mockResolvedValue(true);
    blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue([]);
    service = new EventStatisticsService(repository, events, premium, blocks);
  });

  describe('countView', () => {
    it('adds an open to the day in Prague, with nothing about the viewer', async () => {
      events.isViewCounted.mockResolvedValue(true);

      await service.countView('e1', { id: 'u2' } as Identity, 'token', now);

      expect(events.isViewCounted).toHaveBeenCalledWith(
        'e1',
        { id: 'u2' },
        'token',
        now,
      );
      expect(repository.addView).toHaveBeenCalledWith('e1', '2030-01-20');
    });

    it('adds nothing when the open does not count', async () => {
      events.isViewCounted.mockResolvedValue(false);

      await service.countView('e1', organizer, undefined, now);

      expect(repository.addView).not.toHaveBeenCalled();
    });

    it('does not find an event the viewer may not see', async () => {
      events.isViewCounted.mockRejectedValue(new NotFoundException());

      await expect(
        service.countView('e1', undefined, undefined, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.addView).not.toHaveBeenCalled();
    });
  });

  describe('getStatistics', () => {
    it('gives the main organizer with premium the numbers', async () => {
      await expect(
        service.getStatistics(organizer, 'e1', now),
      ).resolves.toEqual({
        views: 3,
        viewsSince: '2030-01-20',
        days: [{ day: '2030-01-20', views: 3 }],
        requested: 2,
        approved: 1,
        cancelled: 0,
      });
      expect(premium.isPremium).toHaveBeenCalledWith('u1', now);
    });

    it('leaves out the people blocked from the organizer', async () => {
      blocks.hiddenFor.mockResolvedValue(['blocker']);

      await service.getStatistics(organizer, 'e1', now);

      expect(blocks.hiddenFor).toHaveBeenCalledWith('u1');
      expect(repository.getSeatCounts).toHaveBeenCalledWith('e1', ['blocker']);
    });

    it('refuses the main organizer without premium before reading anything', async () => {
      premium.isPremium.mockResolvedValue(false);

      const error: unknown = await service
        .getStatistics(organizer, 'e1', now)
        .catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as HttpException).getResponse()).toMatchObject({
        violations: ['PREMIUM_REQUIRED'],
      });
      expect(repository.getDayViews).not.toHaveBeenCalled();
      expect(repository.getSeatCounts).not.toHaveBeenCalled();
    });

    // A co-organizer with premium of their own is refused as well.
    it('refuses everyone else, premium or not', async () => {
      events.getEventOfMainOrganizer.mockRejectedValue(new NotFoundException());

      await expect(
        service.getStatistics({ id: 'u2' } as Identity, 'e1', now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getDayViews).not.toHaveBeenCalled();
    });
  });
});
