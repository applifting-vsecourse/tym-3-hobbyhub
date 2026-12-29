import { EventListItem } from '@/modules/event/domain/event';
import { EventListItemResponseDto } from './event-list-item.response.dto';

const aCard = (overrides: Partial<EventListItem> = {}): EventListItem =>
  ({
    id: 'e1',
    title: 'Čtvrteční florbal',
    organizerId: 'u1',
    organizerName: 'florbal_marek',
    activity: { id: 'a1', name: 'Florbal', icon: 'florbal' },
    ...overrides,
  }) as EventListItem;

describe('EventListItemResponseDto', () => {
  // ADR-0041: a visitor must not learn even that the badge exists.
  it('leaves the premium of the organizer out when it is not for the viewer', () => {
    expect(EventListItemResponseDto.fromDomain(aCard())).not.toHaveProperty(
      'isOrganizerPremium',
    );
  });

  it.each([true, false])('passes the badge on: %s', (isOrganizerPremium) => {
    expect(
      EventListItemResponseDto.fromDomain(aCard({ isOrganizerPremium })),
    ).toMatchObject({ isOrganizerPremium });
  });

  it('never names the account of the organizer', () => {
    expect(EventListItemResponseDto.fromDomain(aCard())).not.toHaveProperty(
      'organizerId',
    );
  });
});
