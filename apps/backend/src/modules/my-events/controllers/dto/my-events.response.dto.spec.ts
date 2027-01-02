import { EventListItem } from '@/modules/event/domain/event';
import { EventListItemResponseDto } from '@/shared/dto/event-list-item.response.dto';
import {
  PastEventsResponseDto,
  SavedEventsResponseDto,
  UpcomingEventsResponseDto,
} from './my-events.response.dto';

const event = {
  id: 'e1',
  startAt: new Date('2030-01-02T10:00:00Z'),
  endAt: new Date('2030-01-02T12:00:00Z'),
  activity: { id: 'a1', name: 'Florbal', icon: 'florbal' },
  group: null,
  isHidden: true,
  visibility: 'PRIVATE',
} as unknown as EventListItem;
const page = { total: 1, nextOffset: null };

// Visibility matrix: that an administrator hid the event, and that it is
// private, is for its organizers only.
describe('UpcomingEventsResponseDto', () => {
  it.each([
    ['HOST' as const, true],
    ['APPROVED' as const, false],
  ])(
    'tells %s whether the event is hidden or private: %s',
    (status, isTold) => {
      const response = UpcomingEventsResponseDto.fromDomain({
        ...page,
        items: [
          {
            status,
            event,
            pendingRequestCount: 0,
            needsPeople: false,
            canBoost: false,
          },
        ],
      });

      expect(response.items).toEqual([
        {
          status,
          event: EventListItemResponseDto.fromDomain(event),
          isHidden: isTold,
          isPrivate: isTold,
          isGroupOnly: false,
          pendingRequestCount: 0,
          needsPeople: false,
          canBoost: false,
        },
      ]);
    },
  );

  it.each([
    ['HOST' as const, true],
    ['APPROVED' as const, false],
  ])(
    'tells %s whether the event is only for its group: %s',
    (status, isTold) => {
      const { items } = UpcomingEventsResponseDto.fromDomain({
        ...page,
        items: [
          {
            status,
            event: { ...event, visibility: 'GROUP_ONLY' },
            pendingRequestCount: 0,
            needsPeople: false,
            canBoost: false,
          },
        ],
      });

      expect(items[0]).toMatchObject({
        isPrivate: false,
        isGroupOnly: isTold,
      });
    },
  );
});

// Visibility matrix: whether an event was called off is for everyone who sees
// it, so a person who left it or was turned down gets it too; nothing else
// about why or about the others.
describe('PastEventsResponseDto', () => {
  it('adds only the own application and whether the event was called off to its card', () => {
    const response = PastEventsResponseDto.fromDomain({
      ...page,
      items: [
        {
          isHost: false,
          status: 'WITHDRAWN',
          event,
          isEventCancelled: true,
          canRateOrganizer: false,
          participantsToRate: 0,
        },
      ],
    });

    expect(response.items).toEqual([
      {
        isHost: false,
        status: 'WITHDRAWN',
        event: EventListItemResponseDto.fromDomain(event),
        isEventCancelled: true,
        isHidden: false,
        isPrivate: false,
        canRateOrganizer: false,
        participantsToRate: 0,
      },
    ]);
  });
});

// Visibility matrix: a saved event comes as the card everyone sees, plus the
// person's own watching; nothing about who else saved or watches it, or how
// many do.
describe('SavedEventsResponseDto', () => {
  it('adds only the own watching to the card of the event list', () => {
    const response = SavedEventsResponseDto.fromDomain({
      ...page,
      items: [
        {
          ...event,
          watchesFreeSpot: true,
          hasFreedSpot: false,
          canWatchFreeSpot: false,
        },
      ],
    });

    expect(Object.keys(response.items[0]!).sort()).toEqual(
      [
        ...Object.keys(EventListItemResponseDto.fromDomain(event)),
        'watchesFreeSpot',
        'hasFreedSpot',
        'canWatchFreeSpot',
      ].sort(),
    );
  });
});
