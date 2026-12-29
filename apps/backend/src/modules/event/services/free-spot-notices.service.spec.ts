import { FreeSpotNoticeRepository } from '@/modules/event/repositories/free-spot-notice.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Logger } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { FreeSpotNoticesService } from './free-spot-notices.service';

const now = new Date('2030-01-10T12:00:00Z');
const notice = { eventId: 'e1', skippedUserIds: ['gold'] };

describe('FreeSpotNoticesService', () => {
  const setup = (): {
    repository: MockProxy<FreeSpotNoticeRepository>;
    events: MockProxy<EventsService>;
    service: FreeSpotNoticesService;
  } => {
    const repository = mock<FreeSpotNoticeRepository>();
    const events = mock<EventsService>();
    return {
      repository,
      events,
      service: new FreeSpotNoticesService(repository, events),
    };
  };

  it('passes on every notice that is due', async () => {
    const { repository, events, service } = setup();
    repository.takeNextDue
      .mockResolvedValueOnce(notice)
      .mockResolvedValueOnce({ eventId: 'e2', skippedUserIds: [] })
      .mockResolvedValue(null);

    await service.tick(now);

    expect(repository.takeNextDue).toHaveBeenCalledWith(now);
    expect(events.notifyWaitingWatchers.mock.calls).toEqual([
      [notice, now],
      [{ eventId: 'e2', skippedUserIds: [] }, now],
    ]);
  });

  it('survives a failed pass and works again on the next one', async () => {
    const { repository, events, service } = setup();
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    repository.takeNextDue
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(notice)
      .mockResolvedValue(null);

    await service.tick(now);
    await service.tick(now);

    expect(logged).toHaveBeenCalledTimes(1);
    expect(events.notifyWaitingWatchers).toHaveBeenCalledTimes(1);
    logged.mockRestore();
  });
});
