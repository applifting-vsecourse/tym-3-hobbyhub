import { Event, Prisma } from '@/generated/prisma/client';
import { anEvent } from '@/test/event-row';
import { mapPrismaEventToListItem } from './event.mapper';

describe('mapPrismaEventToListItem', () => {
  it('counts people brought by the organizer as taken seats', () => {
    expect(mapPrismaEventToListItem(anEvent()).takenCount).toBe(6);
  });

  it('keeps only the approximate place', () => {
    const item = mapPrismaEventToListItem(
      anEvent({ locationStreet: 'Chabařovická 1' } as Partial<Event>),
    );

    expect(item).toMatchObject({
      placeName: 'ZŠ Kobylisy',
      district: 'Praha 8',
      city: 'Praha',
    });
    expect(item).not.toHaveProperty('locationStreet');
    expect(item).not.toHaveProperty('locationLatitude');
  });

  // A hidden address may be someone's home.
  it('neither names nor exactly locates a place whose address is hidden', () => {
    const item = mapPrismaEventToListItem(
      anEvent({
        isAddressPublic: false,
        locationLatitude: new Prisma.Decimal(50.13),
        locationLongitude: new Prisma.Decimal(14.45),
      } as Partial<Event>),
    );

    // ADR-0033: only the middle of its grid cell, with the area around it.
    expect(item).toMatchObject({
      isAddressPublic: false,
      placeName: null,
      latitude: 50.135,
      longitude: 14.445313,
      approximateRadiusM: 800,
      district: 'Praha 8',
    });
  });

  it('locates a public address exactly', () => {
    const item = mapPrismaEventToListItem(
      anEvent({
        isAddressPublic: true,
        locationLatitude: new Prisma.Decimal(50.13),
        locationLongitude: new Prisma.Decimal(14.45),
      } as Partial<Event>),
    );

    expect(item).toMatchObject({
      latitude: 50.13,
      longitude: 14.45,
      approximateRadiusM: null,
    });
  });

  it('has no position without coordinates, hidden or not', () => {
    const item = mapPrismaEventToListItem(
      anEvent({
        isAddressPublic: false,
        locationLatitude: null,
        locationLongitude: null,
      } as Partial<Event>),
    );

    expect(item).toMatchObject({
      latitude: null,
      longitude: null,
      approximateRadiusM: null,
    });
  });

  it('has no level when the organizer did not set one', () => {
    expect(mapPrismaEventToListItem(anEvent({}, 0, null)).level).toBeNull();
  });

  // A row on a large screen says who runs the event and what a seat costs.
  it('names the organizer, a public group and the contribution', () => {
    const item = mapPrismaEventToListItem({
      ...anEvent({
        contributionAmount: new Prisma.Decimal(150),
      } as Partial<Event>),
      group: {
        id: 'g1',
        name: 'Florbal Kobylisy',
        visibility: 'PUBLIC',
        status: 'ACTIVE',
      },
    });

    expect(item).toMatchObject({
      organizerName: 'Jana Nováková',
      group: { id: 'g1', name: 'Florbal Kobylisy' },
      contributionAmount: 150,
    });
  });

  it('does not name a private group', () => {
    const item = mapPrismaEventToListItem({
      ...anEvent(),
      group: {
        id: 'g1',
        name: 'Tajný klub',
        visibility: 'PRIVATE',
        status: 'ACTIVE',
      },
    });

    expect(item.group).toBeNull();
    expect(item.contributionAmount).toBeNull();
  });
});
