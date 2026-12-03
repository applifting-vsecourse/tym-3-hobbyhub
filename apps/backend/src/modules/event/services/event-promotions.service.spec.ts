import { Event, EventListItem } from '@/modules/event/domain/event';
import { EventRepository } from '@/modules/event/repositories/event.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { EventPromotionsService } from './event-promotions.service';

// #298, ADR-0034: topping an event.

const organizer = new Identity('org', 'jana@example.com', 'Jana', true);
const now = new Date('2030-01-15T12:00:00Z');
const month = {
  start: new Date('2030-01-10T00:00:00Z'),
  end: new Date('2030-02-10T00:00:00Z'),
};

const anEvent = (overrides: Partial<Event> = {}): Event =>
  ({
    id: 'e1',
    organizerId: 'org',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    isHidden: false,
    startAt: new Date('2030-01-20T18:00:00Z'),
    ...overrides,
  }) as Event;

describe('EventPromotionsService', () => {
  const setup = ({
    premiumMonth = month as typeof month | null,
    used = 0,
    isPromoted = false,
    event = anEvent(),
  } = {}): {
    repository: ReturnType<typeof mock<EventRepository>>;
    eventsService: ReturnType<typeof mock<EventsService>>;
    service: EventPromotionsService;
  } => {
    const repository = mock<EventRepository>();
    const eventsService = mock<EventsService>();
    const premium = mock<PremiumStatus>();
    premium.paidMonth.mockResolvedValue(premiumMonth);
    repository.countPromotions.mockResolvedValue(used);
    repository.isPromoted.mockResolvedValue(isPromoted);
    repository.promoteEvent.mockResolvedValue({ ok: true });
    eventsService.getEventOfOrganizer.mockResolvedValue(event);
    return {
      repository,
      eventsService,
      service: new EventPromotionsService(repository, eventsService, premium),
    };
  };

  const violationsOf = async (promise: Promise<unknown>): Promise<unknown> => {
    const error = await promise.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BadRequestException);
    return (
      (error as BadRequestException).getResponse() as { violations: unknown }
    ).violations;
  };

  it('tops the event in the paid month and says what is left', async () => {
    const { service, repository } = setup();
    repository.countPromotions
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1);

    await expect(service.promoteEvent(organizer, 'e1', now)).resolves.toEqual({
      limit: 3,
      used: 1,
      remaining: 2,
      renewsAt: month.end,
    });
    expect(repository.promoteEvent).toHaveBeenCalledWith(
      'e1',
      'org',
      month,
      now,
    );
  });

  it('leaves the check of who organizes to the events service', async () => {
    const { service, eventsService, repository } = setup();
    eventsService.getEventOfOrganizer.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(service.promoteEvent(organizer, 'e1', now)).rejects.toThrow(
      ForbiddenException,
    );
    expect(repository.promoteEvent).not.toHaveBeenCalled();
  });

  it('refuses without premium', async () => {
    const { service, repository } = setup({ premiumMonth: null });

    await expect(
      violationsOf(service.promoteEvent(organizer, 'e1', now)),
    ).resolves.toEqual(['NOT_PREMIUM']);
    expect(repository.promoteEvent).not.toHaveBeenCalled();
  });

  it('refuses once the month is spent', async () => {
    const { service } = setup({ used: 3 });

    await expect(
      violationsOf(service.promoteEvent(organizer, 'e1', now)),
    ).resolves.toEqual(['NO_PROMOTION_LEFT']);
  });

  it('refuses an event topped already, or one the list cannot show', async () => {
    await expect(
      violationsOf(
        setup({ isPromoted: true }).service.promoteEvent(organizer, 'e1', now),
      ),
    ).resolves.toEqual(['ALREADY_PROMOTED']);
    await expect(
      violationsOf(
        setup({
          event: anEvent({ visibility: 'GROUP_ONLY' }),
        }).service.promoteEvent(organizer, 'e1', now),
      ),
    ).resolves.toEqual(['EVENT_NOT_PROMOTABLE']);
  });

  it('reports what the write found when another request came first', async () => {
    const { service, repository } = setup();
    repository.promoteEvent.mockResolvedValue({
      ok: false,
      violation: 'NO_PROMOTION_LEFT',
    });

    await expect(
      violationsOf(service.promoteEvent(organizer, 'e1', now)),
    ).resolves.toEqual(['NO_PROMOTION_LEFT']);
  });

  it('gives the overview: the allowance and the events topped now', async () => {
    const { service, repository } = setup({ used: 2 });
    const topped = [{ id: 'e1' } as EventListItem];
    repository.getPromotedEvents.mockResolvedValue(topped);

    await expect(service.getOverview(organizer, now)).resolves.toEqual({
      allowance: { limit: 3, used: 2, remaining: 1, renewsAt: month.end },
      events: topped,
    });
    expect(repository.getPromotedEvents).toHaveBeenCalledWith('org', now);
  });
});
