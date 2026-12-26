import {
  canSeeEvent,
  eventChangeViolations,
  eventListFilterViolations,
  eventModerationViolations,
  eventRuleViolations,
  externalGroupsTotal,
  externalSpotsViolations,
  foldForSearch,
  inviteLinkViolations,
  isInviteValid,
  isOrganizerOf,
  moderationConcernsPeople,
  occupancyOf,
  promotesSubstitutes,
  spotBecameFree,
  substituteRoomOf,
} from '@/modules/event/domain/event';

// ADR-0051.
describe('substituteRoomOf', () => {
  it.each<[string, Parameters<typeof substituteRoomOf>[0], string]>([
    [
      'open without a maximum',
      { allowsSubstitutes: true, maxSubstitutes: null, substituteCount: 40 },
      'OPEN',
    ],
    [
      'open below the maximum',
      { allowsSubstitutes: true, maxSubstitutes: 3, substituteCount: 2 },
      'OPEN',
    ],
    [
      'full at the maximum',
      { allowsSubstitutes: true, maxSubstitutes: 3, substituteCount: 3 },
      'FULL',
    ],
    [
      'full above a lowered maximum',
      { allowsSubstitutes: true, maxSubstitutes: 1, substituteCount: 3 },
      'FULL',
    ],
    [
      'off when switched off',
      { allowsSubstitutes: false, maxSubstitutes: null, substituteCount: 0 },
      'OFF',
    ],
  ])('is %s', (_, event, expected) => {
    expect(substituteRoomOf(event)).toBe(expected);
  });
});

describe('promotesSubstitutes', () => {
  const now = new Date('2030-01-01T12:00:00Z');
  const event = {
    status: 'PUBLISHED' as const,
    isHidden: false,
    startAt: new Date('2030-01-01T18:00:00Z'),
  };

  it('moves substitutes up on a published event before its start', () => {
    expect(promotesSubstitutes(event, now)).toBe(true);
  });

  it.each([
    ['hidden', { isHidden: true }],
    ['started', { startAt: now }],
    ['cancelled', { status: 'CANCELLED' as const }],
  ])('moves nobody up on an event that is %s', (_, change) => {
    expect(promotesSubstitutes({ ...event, ...change }, now)).toBe(false);
  });
});

// The one moment the people watching a full event hear about.
describe('spotBecameFree', () => {
  it.each([
    [0, 1, true],
    [0, 3, true],
    [1, 2, false],
    [0, 0, false],
    [1, 0, false],
    [2, 1, false],
  ])(
    'from %i free seats to %i is %s',
    (freeSpotsBefore, freeSpotsAfter, expected) => {
      expect(spotBecameFree({ freeSpotsBefore, freeSpotsAfter })).toBe(
        expected,
      );
    },
  );
});

describe('occupancyOf', () => {
  it('adds seats taken outside the app to the approved participants', () => {
    expect(
      occupancyOf({
        minParticipants: 8,
        maxParticipants: 12,
        externalOccupiedSpots: 4,
        approvedCount: 1,
      }),
    ).toEqual({
      externalOccupiedSpots: 4,
      approvedCount: 1,
      occupiedSpots: 5,
      missingToMinimum: 3,
      freeSpots: 7,
      fillState: 'BELOW_MINIMUM',
    });
  });

  it.each([
    [8, 'MINIMUM_REACHED'],
    [12, 'FULL'],
  ] as const)('with %i occupied the state is %s', (occupied, fillState) => {
    expect(
      occupancyOf({
        minParticipants: 8,
        maxParticipants: 12,
        externalOccupiedSpots: occupied,
        approvedCount: 0,
      }),
    ).toMatchObject({ missingToMinimum: 0, fillState });
  });
});

describe('canSeeEvent', () => {
  const nobody = { isGroupMember: false, isInvolved: false, hasInvite: false };

  it('shows a public event to everyone', () => {
    expect(canSeeEvent('PUBLIC', nobody)).toBe(true);
  });

  it.each([
    ['a member of its group', { ...nobody, isGroupMember: true }, true],
    ['someone holding a seat', { ...nobody, isInvolved: true }, true],
    ['anyone else', nobody, false],
  ])('shows a group-only event to %s: %s', (_name, viewer, expected) => {
    expect(canSeeEvent('GROUP_ONLY', viewer)).toBe(expected);
  });

  it.each([
    ['someone on it', { ...nobody, isInvolved: true }, true],
    ['someone with the invite link', { ...nobody, hasInvite: true }, true],
    ['a member of some group', { ...nobody, isGroupMember: true }, false],
    ['anyone else', nobody, false],
  ])('shows a private event to %s: %s', (_name, viewer, expected) => {
    expect(canSeeEvent('PRIVATE', viewer)).toBe(expected);
  });
});

describe('the invite link of a private event', () => {
  const now = new Date('2030-01-01T12:00:00Z');
  const event = {
    visibility: 'PRIVATE' as const,
    inviteToken: 'secret',
    endAt: new Date('2030-01-01T13:00:00Z'),
  };

  it('opens the event with the right token until its end', () => {
    expect(isInviteValid(event, 'secret', now)).toBe(true);
  });

  it.each([
    ['with another token', event, 'old'],
    ['without a token', event, undefined],
    ['when the link is off', { ...event, inviteToken: null }, 'secret'],
    ['once the event is over', { ...event, endAt: now }, 'secret'],
    [
      'when the event is not private',
      { ...event, visibility: 'GROUP_ONLY' as const },
      'secret',
    ],
  ])('does not open it %s', (_name, facts, invite) => {
    expect(isInviteValid(facts, invite, now)).toBe(false);
  });

  it('is managed only on a private event that is not over', () => {
    expect(inviteLinkViolations(event, now)).toEqual([]);
    expect(
      inviteLinkViolations({ ...event, visibility: 'PUBLIC' }, now),
    ).toEqual(['EVENT_NOT_PRIVATE']);
    expect(inviteLinkViolations({ ...event, endAt: now }, now)).toEqual([
      'EVENT_OVER',
    ]);
  });
});

describe('isOrganizerOf', () => {
  const event = { organizerIds: ['organizer', 'co-organizer'] };

  it.each(['organizer', 'co-organizer'])('lets the %s run the event', (id) => {
    expect(isOrganizerOf(event, id)).toBe(true);
  });

  it('keeps anyone else out', () => {
    expect(isOrganizerOf(event, 'stranger')).toBe(false);
    expect(isOrganizerOf({ organizerIds: [] }, 'organizer')).toBe(false);
  });
});

describe('eventRuleViolations', () => {
  const now = new Date('2026-10-19T10:00:00Z');
  const valid = {
    startAt: new Date('2026-10-22T18:00:00Z'),
    endAt: new Date('2026-10-22T19:30:00Z'),
    minParticipants: 8,
    maxParticipants: 12,
    externalOccupiedSpots: 4,
  };

  it('accepts a sound event', () => {
    expect(eventRuleViolations(valid, now)).toEqual([]);
  });

  it.each([
    ['START_NOT_IN_FUTURE', { startAt: now }],
    [
      'START_NOT_IN_FUTURE',
      {
        startAt: new Date('2026-10-18T18:00:00Z'),
        endAt: new Date('2026-10-18T19:00:00Z'),
      },
    ],
    ['END_NOT_AFTER_START', { endAt: valid.startAt }],
    ['MIN_ABOVE_MAX', { minParticipants: 13 }],
    ['OCCUPIED_ABOVE_MAX', { externalOccupiedSpots: 13 }],
    ['NOTE_WITHOUT_AMOUNT', { contributionNote: 'na místě' }],
  ] as const)('reports %s', (violation, override) => {
    expect(eventRuleViolations({ ...valid, ...override }, now)).toContain(
      violation,
    );
  });

  it('reports every broken rule at once', () => {
    expect(
      eventRuleViolations(
        { ...valid, minParticipants: 20, externalOccupiedSpots: 15 },
        now,
      ),
    ).toEqual(['MIN_ABOVE_MAX', 'OCCUPIED_ABOVE_MAX']);
  });

  // A composition of the seats outside the app may cover them in part.
  it('accepts groups holding at most the seats outside the app', () => {
    expect(
      eventRuleViolations(
        {
          ...valid,
          externalGroups: [
            { gender: 'MALE', age: 25, count: 3 },
            { gender: 'FEMALE', age: 30, count: 1 },
          ],
        },
        now,
      ),
    ).toEqual([]);
    expect(
      eventRuleViolations(
        { ...valid, externalGroups: [{ gender: 'MALE', age: 25, count: 1 }] },
        now,
      ),
    ).toEqual([]);
  });

  it('reports groups holding more people than the seats outside the app', () => {
    expect(
      eventRuleViolations(
        {
          ...valid,
          externalOccupiedSpots: 4,
          externalGroups: [
            { gender: 'MALE', age: 25, count: 3 },
            { gender: 'FEMALE', age: 30, count: 3 },
          ],
        },
        now,
      ),
    ).toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
  });
});

describe('externalGroupsTotal', () => {
  it('adds up the people of every group', () => {
    expect(externalGroupsTotal([])).toBe(0);
    expect(
      externalGroupsTotal([
        { gender: 'MALE', age: 25, count: 3 },
        { gender: 'FEMALE', age: 30, count: 2 },
      ]),
    ).toBe(5);
  });
});

describe('foldForSearch', () => {
  it('ignores case, diacritics and outer spaces', () => {
    expect(foldForSearch('  Čtvrteční FLORBAL ')).toBe('ctvrtecni florbal');
    expect(foldForSearch('Brno-Žabovřesky')).toBe('brno-zabovresky');
  });
});

describe('eventListFilterViolations', () => {
  it('accepts open and ordered ranges', () => {
    expect(eventListFilterViolations({})).toEqual([]);
    expect(eventListFilterViolations({ dateFrom: '2026-11-15' })).toEqual([]);
    expect(
      eventListFilterViolations({
        dateFrom: '2026-11-15',
        dateTo: '2026-11-15',
      }),
    ).toEqual([]);
  });

  it('refuses a range that ends before it starts', () => {
    expect(
      eventListFilterViolations({
        dateFrom: '2026-11-16',
        dateTo: '2026-11-15',
      }),
    ).toEqual(['DATE_FROM_AFTER_DATE_TO']);
  });

  it('refuses reversed price, duration and capacity ranges', () => {
    expect(
      eventListFilterViolations({
        priceFrom: 200,
        priceTo: 100,
        durationHoursFrom: 3,
        durationHoursTo: 1,
        capacityFrom: 10,
        capacityTo: 5,
      }),
    ).toEqual([
      'PRICE_FROM_AFTER_PRICE_TO',
      'DURATION_FROM_AFTER_DURATION_TO',
      'CAPACITY_FROM_AFTER_CAPACITY_TO',
    ]);
  });

  it('accepts equal and half-open number ranges', () => {
    expect(
      eventListFilterViolations({ priceFrom: 0, priceTo: 0, capacityFrom: 4 }),
    ).toEqual([]);
  });
});

describe('eventChangeViolations', () => {
  const now = new Date('2026-10-23T12:00:00Z');
  const later = new Date('2026-10-24T12:00:00Z');
  const event = {
    status: 'PUBLISHED' as const,
    venueType: 'PLACE' as const,
    startAt: later,
    externalOccupiedSpots: 4,
    approvedCount: 3,
    isHidden: false,
  };

  it('lets a future event be edited', () => {
    expect(
      eventChangeViolations(
        event,
        {
          kind: 'update',
          maxParticipants: 7,
          externalOccupiedSpots: 4,
          venueType: 'PLACE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual([]);
  });

  it('lets a draft be edited', () => {
    expect(
      eventChangeViolations(
        { ...event, status: 'DRAFT' },
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: 'PLACE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual([]);
  });

  it('refuses a capacity below the occupied seats', () => {
    expect(
      eventChangeViolations(
        event,
        {
          kind: 'update',
          maxParticipants: 6,
          externalOccupiedSpots: 4,
          venueType: 'PLACE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual(['MAX_BELOW_OCCUPIED']);
  });

  it('counts the outside seats of the edit itself', () => {
    expect(
      eventChangeViolations(
        event,
        {
          kind: 'update',
          maxParticipants: 6,
          externalOccupiedSpots: 3,
          venueType: 'PLACE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual([]);
  });

  it.each([
    ['has started', { startAt: now }],
    ['is cancelled', { status: 'CANCELLED' as const }],
    ['is finished', { status: 'FINISHED' as const }],
  ])('refuses editing an event that %s', (_, override) => {
    expect(
      eventChangeViolations(
        { ...event, ...override },
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: 'PLACE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual(['EVENT_NOT_CHANGEABLE']);
  });

  it('lets an online event be edited without an address', () => {
    expect(
      eventChangeViolations(
        { ...event, venueType: 'ONLINE' },
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: 'ONLINE',
          hasLocation: false,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual([]);
  });

  it.each([
    ['an online event to a place', 'ONLINE' as const, 'PLACE' as const],
    ['a place to online', 'PLACE' as const, 'ONLINE' as const],
  ])('refuses turning %s', (_, from, to) => {
    expect(
      eventChangeViolations(
        { ...event, venueType: from },
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: to,
          hasLocation: to !== 'ONLINE',
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual(['VENUE_KIND_CHANGED']);
  });

  it('requires an address for an event at a place', () => {
    expect(
      eventChangeViolations(
        event,
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: 'PLACE',
          hasLocation: false,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual(['LOCATION_REQUIRED']);
  });

  it('refuses an address for an online event', () => {
    expect(
      eventChangeViolations(
        { ...event, venueType: 'ONLINE' },
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: 'ONLINE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual(['LOCATION_NOT_ALLOWED']);
  });

  // An online event has no address to make public.
  it('refuses a public address for an online event', () => {
    expect(
      eventChangeViolations(
        { ...event, venueType: 'ONLINE' },
        {
          kind: 'update',
          maxParticipants: 12,
          externalOccupiedSpots: 4,
          venueType: 'ONLINE',
          hasLocation: false,
          isAddressPublic: true,
        },
        now,
      ),
    ).toEqual(['LOCATION_NOT_ALLOWED']);
  });

  // The organizer may make the address public or hide it again.
  it.each([true, false])(
    'lets a place make its address public or not (%s)',
    (isAddressPublic) => {
      expect(
        eventChangeViolations(
          event,
          {
            kind: 'update',
            maxParticipants: 12,
            externalOccupiedSpots: 4,
            venueType: 'PLACE',
            hasLocation: true,
            isAddressPublic,
          },
          now,
        ),
      ).toEqual([]);
    },
  );

  it('lets a published future event be cancelled', () => {
    expect(eventChangeViolations(event, { kind: 'cancel' }, now)).toEqual([]);
  });

  it.each([
    ['has started', { startAt: now }],
    ['is a draft', { status: 'DRAFT' as const }],
    ['is already cancelled', { status: 'CANCELLED' as const }],
  ])('refuses cancelling an event that %s', (_, override) => {
    expect(
      eventChangeViolations({ ...event, ...override }, { kind: 'cancel' }, now),
    ).toEqual(['EVENT_NOT_CANCELLABLE']);
  });
});

describe('eventRuleViolations: position', () => {
  const base = {
    startAt: new Date('2030-01-15T18:00:00Z'),
    endAt: new Date('2030-01-15T19:00:00Z'),
    minParticipants: 2,
    maxParticipants: 4,
    externalOccupiedSpots: 0,
  };
  const now = new Date('2029-01-01T00:00:00Z');

  it('accepts no position and a whole one', () => {
    expect(eventRuleViolations(base, now)).toEqual([]);
    expect(
      eventRuleViolations(
        { ...base, location: { latitude: 50.1, longitude: 14.4 } },
        now,
      ),
    ).toEqual([]);
  });

  it.each([[{ latitude: 50.1 }], [{ longitude: 14.4 }]])(
    'refuses half a position %j',
    (location) => {
      expect(eventRuleViolations({ ...base, location }, now)).toEqual([
        'POSITION_INCOMPLETE',
      ]);
    },
  );
});

describe('externalSpotsViolations', () => {
  const now = new Date('2026-10-23T12:00:00Z');
  const event = {
    status: 'PUBLISHED' as const,
    startAt: new Date('2026-10-24T12:00:00Z'),
    maxParticipants: 10,
    approvedCount: 6,
    isHidden: false,
    externalOccupiedSpots: 2,
    externalGroups: [],
  };
  const spots = (
    externalOccupiedSpots: number,
  ): { externalOccupiedSpots: number } => ({ externalOccupiedSpots });

  it('allows the outside seats up to the seats left by the approved', () => {
    expect(externalSpotsViolations(event, spots(4), now)).toEqual([]);
    expect(externalSpotsViolations(event, spots(0), now)).toEqual([]);
  });

  it('refuses more outside seats than the maximum leaves', () => {
    expect(externalSpotsViolations(event, spots(5), now)).toEqual([
      'MAX_BELOW_OCCUPIED',
    ]);
  });

  it('allows a draft too', () => {
    expect(
      externalSpotsViolations({ ...event, status: 'DRAFT' }, spots(1), now),
    ).toEqual([]);
  });

  it.each([
    ['started', { startAt: now }],
    ['cancelled', { status: 'CANCELLED' as const }],
    ['finished', { status: 'FINISHED' as const }],
  ])('refuses an event that has %s', (_, change) => {
    expect(
      externalSpotsViolations({ ...event, ...change }, spots(1), now),
    ).toEqual(['EVENT_NOT_CHANGEABLE']);
  });

  describe('the composition outside the app', () => {
    const described = {
      ...event,
      approvedCount: 0,
      externalGroups: [
        { gender: 'MALE' as const, age: 25, count: 3 },
        { gender: 'FEMALE' as const, age: 30, count: 2 },
      ],
    };

    it('refuses fewer seats than the people the event already describes', () => {
      expect(externalSpotsViolations(described, spots(3), now)).toEqual([
        'EXTERNAL_GROUPS_ABOVE_OCCUPIED',
      ]);
      expect(externalSpotsViolations(described, spots(5), now)).toEqual([]);
    });

    it('checks the new composition instead, when one comes along', () => {
      expect(
        externalSpotsViolations(
          described,
          {
            externalOccupiedSpots: 3,
            externalGroups: [{ gender: 'MALE', age: 25, count: 3 }],
          },
          now,
        ),
      ).toEqual([]);
      expect(
        externalSpotsViolations(
          described,
          {
            externalOccupiedSpots: 3,
            externalGroups: [{ gender: 'MALE', age: 25, count: 4 }],
          },
          now,
        ),
      ).toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
    });

    // Groups alone on the participants page: the seats stay as the event has them.
    it('checks groups sent without a number against the seats the event has', () => {
      const event = { ...described, externalOccupiedSpots: 5 };
      expect(
        externalSpotsViolations(
          event,
          { externalGroups: [{ gender: 'MALE', age: 25, count: 5 }] },
          now,
        ),
      ).toEqual([]);
      expect(
        externalSpotsViolations(
          event,
          { externalGroups: [{ gender: 'MALE', age: 25, count: 6 }] },
          now,
        ),
      ).toEqual(['EXTERNAL_GROUPS_ABOVE_OCCUPIED']);
    });

    it('does not recheck the maximum when only the groups change', () => {
      // More approved people than the maximum leaves: an old event, say.
      const crowded = {
        ...described,
        approvedCount: 9,
        externalOccupiedSpots: 5,
      };
      expect(
        externalSpotsViolations(
          crowded,
          { externalGroups: [{ gender: 'FEMALE', age: 30, count: 2 }] },
          now,
        ),
      ).toEqual([]);
    });
  });
});

describe('eventModerationViolations', () => {
  it('hides a published, cancelled or finished event', () => {
    for (const status of ['PUBLISHED', 'CANCELLED', 'FINISHED'] as const) {
      expect(
        eventModerationViolations({ status, isHidden: false }, 'HIDE'),
      ).toEqual([]);
    }
  });

  it('does not hide a draft, which nobody sees anyway', () => {
    expect(
      eventModerationViolations({ status: 'DRAFT', isHidden: false }, 'HIDE'),
    ).toEqual(['EVENT_IS_DRAFT']);
  });

  it('does not hide an event twice', () => {
    expect(
      eventModerationViolations(
        { status: 'PUBLISHED', isHidden: true },
        'HIDE',
      ),
    ).toEqual(['EVENT_ALREADY_HIDDEN']);
  });

  it('brings back only a hidden event', () => {
    expect(
      eventModerationViolations(
        { status: 'PUBLISHED', isHidden: true },
        'RESTORE',
      ),
    ).toEqual([]);
    expect(
      eventModerationViolations(
        { status: 'PUBLISHED', isHidden: false },
        'RESTORE',
      ),
    ).toEqual(['EVENT_NOT_HIDDEN']);
  });
});

describe('moderationConcernsPeople', () => {
  const now = new Date('2030-01-01T12:00:00Z');
  const later = new Date('2030-01-01T14:00:00Z');
  const earlier = new Date('2030-01-01T10:00:00Z');

  it('concerns the people of an event still on', () => {
    expect(
      moderationConcernsPeople({ status: 'PUBLISHED', endAt: later }, now),
    ).toBe(true);
  });

  it('concerns nobody once it is over or called off', () => {
    expect(
      moderationConcernsPeople({ status: 'PUBLISHED', endAt: earlier }, now),
    ).toBe(false);
    expect(
      moderationConcernsPeople({ status: 'CANCELLED', endAt: later }, now),
    ).toBe(false);
  });
});

describe('a hidden event', () => {
  const later = new Date('2030-01-01T14:00:00Z');
  const now = new Date('2030-01-01T12:00:00Z');
  const hidden = {
    status: 'PUBLISHED' as const,
    venueType: 'PLACE' as const,
    startAt: later,
    maxParticipants: 10,
    approvedCount: 2,
    isHidden: true,
    externalOccupiedSpots: 0,
    externalGroups: [],
  };

  it('cannot be edited', () => {
    expect(
      eventChangeViolations(
        hidden,
        {
          kind: 'update',
          maxParticipants: 10,
          externalOccupiedSpots: 0,
          venueType: 'PLACE',
          hasLocation: true,
          isAddressPublic: false,
        },
        now,
      ),
    ).toEqual(['EVENT_HIDDEN']);
    expect(
      externalSpotsViolations(hidden, { externalOccupiedSpots: 1 }, now),
    ).toEqual(['EVENT_HIDDEN']);
  });

  it('can still be cancelled by its organizer', () => {
    expect(eventChangeViolations(hidden, { kind: 'cancel' }, now)).toEqual([]);
  });
});
