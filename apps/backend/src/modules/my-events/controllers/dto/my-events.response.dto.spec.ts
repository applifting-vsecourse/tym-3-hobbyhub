import { EventListItem } from '@/modules/event/domain/event';
import { EventListItemResponseDto } from '@/shared/dto/event-list-item.response.dto';
import {
  MyApplicationPageResponseDto,
  MyInterestedEventsResponseDto,
} from './my-events.response.dto';

// Visibility matrix: whether an event was called off is for everyone who sees
// it, so a person who left it or was turned down gets it too; nothing else
// about why or about the others.
describe('MyApplicationPageResponseDto', () => {
  it('adds only the own application and whether the event was called off to its card', () => {
    const event = {
      id: 'e1',
      startAt: new Date('2030-01-02T10:00:00Z'),
      endAt: new Date('2030-01-02T12:00:00Z'),
      activity: { id: 'a1', name: 'Florbal', icon: 'florbal' },
      group: null,
    } as unknown as EventListItem;

    const response = MyApplicationPageResponseDto.fromDomain({
      items: [
        {
          status: 'WITHDRAWN',
          event,
          isEventCancelled: true,
          canRateOrganizer: false,
        },
      ],
      total: 1,
      nextOffset: null,
    });

    expect(response.items).toEqual([
      {
        status: 'WITHDRAWN',
        event: EventListItemResponseDto.fromDomain(event),
        isEventCancelled: true,
        canRateOrganizer: false,
      },
    ]);
  });
});

// Visibility matrix: a saved event comes as the card everyone
// sees, plus where it stands, the person's own watching and their own
// application; nothing about who else saved or watches it, or how many do.
describe('MyInterestedEventsResponseDto', () => {
  it('adds only the state, the own watching and the own application to the card of the event list', () => {
    const event = {
      id: 'e1',
      startAt: new Date('2030-01-02T10:00:00Z'),
      endAt: new Date('2030-01-02T12:00:00Z'),
      activity: { id: 'a1', name: 'Florbal', icon: 'florbal' },
      group: null,
    } as unknown as EventListItem;

    const response = MyInterestedEventsResponseDto.fromDomain({
      items: [
        {
          ...event,
          state: 'UPCOMING',
          watchesFreeSpot: true,
          canWatchFreeSpot: false,
          applicationStatus: 'PENDING',
        },
      ],
      total: 1,
    });

    expect(Object.keys(response.items[0]!).sort()).toEqual(
      [
        ...Object.keys(EventListItemResponseDto.fromDomain(event)),
        'state',
        'watchesFreeSpot',
        'canWatchFreeSpot',
        'applicationStatus',
      ].sort(),
    );
    expect(response.items[0]!.state).toBe('UPCOMING');
    expect(response.items[0]!.applicationStatus).toBe('PENDING');
  });
});
