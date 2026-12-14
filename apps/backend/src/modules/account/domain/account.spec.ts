import {
  deletionBlockersOf,
  deletionConfirmationViolations,
  deletionPlanOf,
  OrganizedEvent,
  OwnedGroup,
} from './account';

const NOW = new Date('2030-01-10T12:00:00Z');
const HOUR = 3600 * 1000;

const anEvent = (extra: Partial<OrganizedEvent> = {}): OrganizedEvent => ({
  id: 'e1',
  title: 'Florbal',
  status: 'PUBLISHED',
  startAt: new Date(NOW.getTime() + 24 * HOUR),
  endAt: new Date(NOW.getTime() + 26 * HOUR),
  coOrganizerIds: [],
  ...extra,
});

const aGroup = (extra: Partial<OwnedGroup> = {}): OwnedGroup => ({
  id: 'g1',
  name: 'Florbalisté',
  status: 'ACTIVE',
  adminIds: [],
  otherMemberCount: 3,
  ...extra,
});

describe('deletionConfirmationViolations', () => {
  it('needs the password from an account that has one', () => {
    expect(deletionConfirmationViolations('PASSWORD', {})).toEqual([
      'PASSWORD_REQUIRED',
    ]);
    expect(
      deletionConfirmationViolations('PASSWORD', { password: 'tajne-heslo' }),
    ).toEqual([]);
  });

  it('does not take the word instead of a password', () => {
    expect(
      deletionConfirmationViolations('PASSWORD', { confirmation: 'SMAZAT' }),
    ).toEqual(['PASSWORD_REQUIRED']);
  });

  it.each(['SMAZAT', 'smazat', ' Smazat ', 'DELETE'])(
    'takes "%s" from a Google-only account',
    (confirmation) => {
      expect(
        deletionConfirmationViolations('CONFIRMATION_WORD', { confirmation }),
      ).toEqual([]);
    },
  );

  it.each([undefined, '', 'ano', 'SMAZAT ÚČET'])(
    'refuses "%s" from a Google-only account',
    (confirmation) => {
      expect(
        deletionConfirmationViolations('CONFIRMATION_WORD', { confirmation }),
      ).toEqual(['CONFIRMATION_WORD_MISMATCH']);
    },
  );
});

describe('deletionBlockersOf', () => {
  it('lists a published event still to come that only the person organizes', () => {
    expect(deletionBlockersOf([anEvent()], [], NOW)).toEqual([
      {
        kind: 'EVENT',
        id: 'e1',
        name: 'Florbal',
        startAt: anEvent().startAt,
      },
    ]);
  });

  it('lists an event that is under way', () => {
    const event = anEvent({
      startAt: new Date(NOW.getTime() - HOUR),
      endAt: new Date(NOW.getTime() + HOUR),
    });
    expect(deletionBlockersOf([event], [], NOW)).toHaveLength(1);
  });

  it.each<[string, Partial<OrganizedEvent>]>([
    ['with a co-organizer', { coOrganizerIds: ['u2'] }],
    ['in the past', { endAt: new Date(NOW.getTime() - HOUR) }],
    ['cancelled', { status: 'CANCELLED' }],
    ['a draft', { status: 'DRAFT' }],
  ])('does not list an event %s', (_name, extra) => {
    expect(deletionBlockersOf([anEvent(extra)], [], NOW)).toEqual([]);
  });

  it('lists an active group with members and no other admin', () => {
    expect(deletionBlockersOf([], [aGroup()], NOW)).toEqual([
      { kind: 'GROUP', id: 'g1', name: 'Florbalisté', startAt: null },
    ]);
  });

  it.each<[string, Partial<OwnedGroup>]>([
    ['with another admin', { adminIds: ['u2'] }],
    ['without other members', { otherMemberCount: 0 }],
    ['cancelled', { status: 'CANCELLED' }],
  ])('does not list a group %s', (_name, extra) => {
    expect(deletionBlockersOf([], [aGroup(extra)], NOW)).toEqual([]);
  });

  it('lists the events by their start, before the groups', () => {
    const later = anEvent({
      id: 'e2',
      startAt: new Date(NOW.getTime() + 48 * HOUR),
      endAt: new Date(NOW.getTime() + 50 * HOUR),
    });
    expect(
      deletionBlockersOf([later, anEvent()], [aGroup()], NOW).map(
        (blocker) => blocker.id,
      ),
    ).toEqual(['e1', 'e2', 'g1']);
  });
});

describe('deletionPlanOf', () => {
  it('hands an event over to its first co-organizer and deletes the rest', () => {
    const plan = deletionPlanOf(
      [
        anEvent({ id: 'shared', coOrganizerIds: ['u2', 'u3'] }),
        anEvent({ id: 'own', status: 'FINISHED' }),
      ],
      [],
    );
    expect(plan.eventHandovers).toEqual([
      { eventId: 'shared', newOrganizerId: 'u2' },
    ]);
    expect(plan.eventIdsToDelete).toEqual(['own']);
  });

  it('hands a group over to the longest-serving admin and deletes the rest', () => {
    const plan = deletionPlanOf(
      [],
      [
        aGroup({ id: 'shared', adminIds: ['u4', 'u5'] }),
        aGroup({ id: 'alone', otherMemberCount: 0 }),
      ],
    );
    expect(plan.groupHandovers).toEqual([
      { groupId: 'shared', newOwnerId: 'u4' },
    ]);
    expect(plan.groupIdsToDelete).toEqual(['alone']);
  });
});
