import { EventSeatFacts, isOrganizerOf } from '@/modules/event/domain/event';
import { EventsService } from '@/modules/event/services/events.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  ApplicantProfile,
  ParticipantRecord,
  ParticipationRequest,
  PendingRequestPage,
} from '@/modules/participation-request/domain/participation-request';
import { ParticipationRequestRepository } from '@/modules/participation-request/repositories/participation-request.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { ParticipationRequestsService } from './participation-requests.service';

// Nobody is blocked here; blocks have tests of their own.
const noBlocks = (): MockProxy<UserBlockVisibility> => {
  const blocks = mock<UserBlockVisibility>();
  blocks.hiddenFor.mockResolvedValue([]);
  blocks.hiddenFrom.mockResolvedValue([]);
  blocks.blockedBy.mockResolvedValue([]);
  return blocks;
};

const user = { id: 'u1' } as Identity;
const now = new Date('2030-01-01T12:00:00Z');

const anEvent = (overrides: Partial<EventSeatFacts> = {}): EventSeatFacts => ({
  id: 'e1',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  groupId: null,
  inviteToken: null,
  startAt: new Date('2030-01-01T18:00:00Z'),
  endAt: new Date('2030-01-01T20:00:00Z'),
  approvalMode: 'MANUAL',
  organizerIds: ['organizer'],
  freeSpots: 2,
  isHidden: false,
  allowsSubstitutes: true,
  maxSubstitutes: null,
  substituteCount: 0,
  hasSeat: false,
  isSubstitute: false,
  ...overrides,
});

const aRequest = (
  overrides: Partial<ParticipationRequest> = {},
): ParticipationRequest => ({
  id: 'r1',
  eventId: 'e1',
  userId: 'u1',
  status: 'PENDING',
  message: null,
  requestedAt: now,
  decidedAt: null,
  decisionMessage: null,
  ...overrides,
});

const profile: ApplicantProfile = {
  name: 'Honza',
  image: null,
  bio: 'Hraju třetím rokem.',
  hasVerifiedEmail: true,
};

// The `violations` codes of a refused request.
const violationsOf = async (promise: Promise<unknown>): Promise<unknown> => {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(BadRequestException);
  return (
    (error as BadRequestException).getResponse() as {
      violations: unknown;
    }
  ).violations;
};

describe('ParticipationRequestsService', () => {
  const setup = (
    event: EventSeatFacts | null = anEvent(),
    requests: ParticipationRequest[] = [],
  ): {
    repository: MockProxy<ParticipationRequestRepository>;
    events: MockProxy<EventsService>;
    notifications: MockProxy<NotificationsService>;
    premium: MockProxy<PremiumStatus>;
    service: ParticipationRequestsService;
  } => {
    const repository = mock<ParticipationRequestRepository>();
    const events = mock<EventsService>();
    const notifications = mock<NotificationsService>();
    events.getVisibleEventSeatFacts.mockResolvedValue(event);
    // As the event module answers: the event to its organizers, 404 to the rest.
    events.getOrganizedEvent.mockImplementation((_eventId, who) =>
      event && isOrganizerOf(event, who.id)
        ? Promise.resolve(event)
        : Promise.reject(new NotFoundException('Event not found')),
    );
    repository.getRequestsOf.mockResolvedValue(requests);
    repository.getApplicantProfile.mockResolvedValue(profile);
    repository.getSeatStatus.mockResolvedValue(null);
    const premium = mock<PremiumStatus>();
    premium.premiumAmong.mockResolvedValue(new Set());
    return {
      repository,
      events,
      notifications,
      premium,
      service: new ParticipationRequestsService(
        repository,
        events,
        notifications,
        noBlocks(),
        premium,
      ),
    };
  };

  describe('requestToJoin', () => {
    // The event module decides with the invite link the person came with.
    it('passes the invite link of a private event on', async () => {
      const { repository, events, service } = setup();
      repository.createPending.mockResolvedValue(aRequest());

      await service.requestToJoin(user, 'e1', undefined, now, 'secret');
      await service.getMyRequestState(user, 'e1', now, 'secret');

      expect(events.getVisibleEventSeatFacts.mock.calls).toEqual([
        ['e1', 'u1', 'secret'],
        ['e1', 'u1', 'secret'],
      ]);
    });

    it('creates a pending request of the signed-in user', async () => {
      const { repository, service } = setup();
      const created = aRequest({ message: 'Ahoj' });
      repository.createPending.mockResolvedValue(created);

      await expect(
        service.requestToJoin(user, 'e1', 'Ahoj', now),
      ).resolves.toEqual({ request: created, isSubstitute: false });
      expect(repository.createPending).toHaveBeenCalledWith({
        eventId: 'e1',
        userId: 'u1',
        message: 'Ahoj',
        at: now,
      });
    });

    // ADR-0015: the organizers have a decision to make.
    it('tells the organizers about the waiting request', async () => {
      const { repository, notifications, service } = setup();
      repository.createPending.mockResolvedValue(aRequest());

      await service.requestToJoin(user, 'e1', undefined, now);

      expect(notifications.notifyNewParticipationRequest).toHaveBeenCalledWith({
        event: anEvent(),
        applicant: user,
        withEmail: true,
      });
    });

    // Asking, withdrawing and asking again e-mails the organizers once.
    describe('asked again after withdrawing one', () => {
      const withdrawnAt = (decidedAt: Date): ParticipationRequest =>
        aRequest({ id: 'r0', status: 'WITHDRAWN', decidedAt });

      it('tells the organizers in the bell only, within the quiet hours', async () => {
        const { repository, notifications, service } = setup(anEvent(), [
          withdrawnAt(new Date('2030-01-01T11:30:00Z')),
        ]);
        repository.createPending.mockResolvedValue(aRequest());

        await expect(
          service.requestToJoin(user, 'e1', undefined, now),
        ).resolves.toEqual({ request: aRequest(), isSubstitute: false });

        expect(
          notifications.notifyNewParticipationRequest,
        ).toHaveBeenCalledWith({
          event: anEvent(),
          applicant: user,
          withEmail: false,
        });
      });

      it('e-mails them again once the quiet hours are over', async () => {
        const { repository, notifications, service } = setup(anEvent(), [
          withdrawnAt(new Date('2030-01-01T02:00:00Z')),
        ]);
        repository.createPending.mockResolvedValue(aRequest());

        await service.requestToJoin(user, 'e1', undefined, now);

        expect(
          notifications.notifyNewParticipationRequest,
        ).toHaveBeenCalledWith({
          event: anEvent(),
          applicant: user,
          withEmail: true,
        });
      });
    });

    it('tells nobody when the request was refused', async () => {
      const { repository, notifications, service } = setup(
        anEvent({ freeSpots: 0, allowsSubstitutes: false }),
      );

      await violationsOf(service.requestToJoin(user, 'e1', undefined, now));

      expect(repository.createPending).not.toHaveBeenCalled();
      expect(
        notifications.notifyNewParticipationRequest,
      ).not.toHaveBeenCalled();
    });

    it('says why when the event closed during the write', async () => {
      const { repository, service } = setup();
      repository.createPending.mockResolvedValue('EVENT_CANCELLED');

      await expect(
        service.requestToJoin(user, 'e1', undefined, now),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a full event without substitutes and says why', async () => {
      const { repository, service } = setup(
        anEvent({ freeSpots: 0, allowsSubstitutes: false }),
      );

      await expect(
        violationsOf(service.requestToJoin(user, 'e1', undefined, now)),
      ).resolves.toEqual(['EVENT_FULL']);
      expect(repository.createPending).not.toHaveBeenCalled();
    });

    it('refuses a second pending request', async () => {
      const { repository, service } = setup(anEvent(), [aRequest()]);

      await expect(
        violationsOf(service.requestToJoin(user, 'e1', undefined, now)),
      ).resolves.toEqual(['ALREADY_REQUESTED']);
      expect(repository.createPending).not.toHaveBeenCalled();
    });

    // Two windows sending at once: both pass the read, the index stops one.
    it('refuses the request the database turned away as a duplicate', async () => {
      const { repository, service } = setup();
      repository.createPending.mockResolvedValue(null);

      await expect(
        violationsOf(service.requestToJoin(user, 'e1', undefined, now)),
      ).resolves.toEqual(['ALREADY_REQUESTED']);
    });

    it('answers 404 for an event that is not public', async () => {
      const { repository, service } = setup(null);

      await expect(
        service.requestToJoin(user, 'e1', undefined, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.createPending).not.toHaveBeenCalled();
    });

    describe('with automatic approval', () => {
      const automatic = anEvent({ approvalMode: 'AUTOMATIC' });

      it('approves the request at once and takes the seat', async () => {
        const { repository, notifications, service } = setup(automatic);
        const approved = aRequest({ status: 'APPROVED', decidedAt: now });
        repository.createApproved.mockResolvedValue({
          request: approved,
          joined: 'SEAT',
        });

        await expect(
          service.requestToJoin(user, 'e1', 'Ahoj', now),
        ).resolves.toEqual({ request: approved, isSubstitute: false });
        expect(repository.createApproved).toHaveBeenCalledWith({
          eventId: 'e1',
          userId: 'u1',
          message: 'Ahoj',
          at: now,
        });
        expect(repository.createPending).not.toHaveBeenCalled();
        // Nothing to decide, so no "new request" for the organizers.
        expect(
          notifications.notifyNewParticipationRequest,
        ).not.toHaveBeenCalled();
      });

      it('runs the same rules first', async () => {
        const { repository, service } = setup({
          ...automatic,
          freeSpots: 0,
          allowsSubstitutes: false,
        });

        await expect(
          violationsOf(service.requestToJoin(user, 'e1', undefined, now)),
        ).resolves.toEqual(['EVENT_FULL']);
        expect(repository.createApproved).not.toHaveBeenCalled();
      });

      // ADR-0051: like a seat taken at once, nothing for the organizers
      // to decide.
      it('makes the applicant a substitute on a full event, telling nobody', async () => {
        const { repository, notifications, service } = setup({
          ...automatic,
          freeSpots: 0,
        });
        const approved = aRequest({ status: 'APPROVED', decidedAt: now });
        repository.createApproved.mockResolvedValue({
          request: approved,
          joined: 'SUBSTITUTE',
        });

        await expect(
          service.requestToJoin(user, 'e1', undefined, now),
        ).resolves.toEqual({ request: approved, isSubstitute: true });
        expect(
          notifications.notifyNewParticipationRequest,
        ).not.toHaveBeenCalled();
      });

      it('moves up the substitutes left waiting next to free seats', async () => {
        const { repository, events, service } = setup({
          ...automatic,
          freeSpots: 8,
          substituteCount: 1,
        });
        repository.createApproved.mockResolvedValue({
          request: aRequest({ status: 'APPROVED', decidedAt: now }),
          joined: 'SEAT',
        });

        await service.requestToJoin(user, 'e1', undefined, now);

        expect(events.fillFreedSpots).toHaveBeenCalledWith(
          'e1',
          null,
          null,
          now,
        );
      });

      it.each([
        ['nobody waits', { freeSpots: 2, substituteCount: 0 }],
        ['the event is full', { freeSpots: 0, substituteCount: 1 }],
      ])('moves nobody up when %s', async (_, seats) => {
        const { repository, events, service } = setup({
          ...automatic,
          ...seats,
        });
        repository.createApproved.mockResolvedValue({
          request: aRequest({ status: 'APPROVED', decidedAt: now }),
          joined: 'SEAT',
        });

        await service.requestToJoin(user, 'e1', undefined, now);

        expect(events.fillFreedSpots).not.toHaveBeenCalled();
      });

      it('refuses a full event with as many substitutes as allowed', async () => {
        const { repository, service } = setup({
          ...automatic,
          freeSpots: 0,
          maxSubstitutes: 2,
          substituteCount: 2,
        });

        await expect(
          violationsOf(service.requestToJoin(user, 'e1', undefined, now)),
        ).resolves.toEqual(['SUBSTITUTES_FULL']);
        expect(repository.createApproved).not.toHaveBeenCalled();
      });

      // The last seat taken by someone else, or by the same person in another
      // window, between the read and the write.
      it.each([
        'EVENT_FULL',
        'SUBSTITUTES_FULL',
        'HAS_SEAT',
        'IS_SUBSTITUTE',
      ] as const)(
        'refuses with %s when the seat went meanwhile',
        async (violation) => {
          const { repository, service } = setup(automatic);
          repository.createApproved.mockResolvedValue(violation);

          await expect(
            violationsOf(service.requestToJoin(user, 'e1', undefined, now)),
          ).resolves.toEqual([violation]);
        },
      );
    });
  });

  describe('getMyRequestState', () => {
    it('shows the pending request and why a new one is refused', async () => {
      const pending = aRequest();
      const { service } = setup(anEvent(), [
        pending,
        aRequest({ id: 'r0', status: 'WITHDRAWN', decidedAt: now }),
      ]);

      await expect(service.getMyRequestState(user, 'e1', now)).resolves.toEqual(
        {
          request: pending,
          violations: ['ALREADY_REQUESTED'],
          seat: null,
          cancelViolations: ['NO_SEAT'],
          joinsAsSubstitute: false,
          substitutePosition: null,
          leaveViolations: ['NOT_SUBSTITUTE'],
          applicant: profile,
        },
      );
    });

    it('is free to ask with no request at all', async () => {
      const { service } = setup();

      await expect(service.getMyRequestState(user, 'e1', now)).resolves.toEqual(
        {
          request: null,
          violations: [],
          seat: null,
          cancelViolations: ['NO_SEAT'],
          joinsAsSubstitute: false,
          substitutePosition: null,
          leaveViolations: ['NOT_SUBSTITUTE'],
          applicant: profile,
        },
      );
    });

    // ADR-0017.
    it('shows a participant their seat and that they may cancel it', async () => {
      const approved = aRequest({ status: 'APPROVED', decidedAt: now });
      const { repository, service } = setup(anEvent({ hasSeat: true }), [
        approved,
      ]);
      repository.getSeatStatus.mockResolvedValue('APPROVED');

      await expect(
        service.getMyRequestState(user, 'e1', now),
      ).resolves.toMatchObject({
        request: approved,
        violations: ['HAS_SEAT'],
        seat: 'APPROVED',
        cancelViolations: [],
      });
    });

    // ADR-0051.
    it('says asking on a full event makes one a substitute', async () => {
      const { service } = setup(anEvent({ freeSpots: 0 }));

      await expect(
        service.getMyRequestState(user, 'e1', now),
      ).resolves.toMatchObject({ violations: [], joinsAsSubstitute: true });
    });

    it('shows a substitute their place and that they may leave', async () => {
      const approved = aRequest({ status: 'APPROVED', decidedAt: now });
      const { repository, service } = setup(
        anEvent({ freeSpots: 0, isSubstitute: true, substituteCount: 3 }),
        [approved],
      );
      repository.getSeatStatus.mockResolvedValue('WAITLISTED');
      repository.getSubstitutePosition.mockResolvedValue(2);

      await expect(
        service.getMyRequestState(user, 'e1', now),
      ).resolves.toMatchObject({
        request: approved,
        violations: ['IS_SUBSTITUTE'],
        seat: 'WAITLISTED',
        cancelViolations: ['NO_SEAT'],
        substitutePosition: 2,
        leaveViolations: [],
      });
      expect(repository.getSubstitutePosition).toHaveBeenCalledWith('e1', 'u1');
    });

    it('lets someone who cancelled their seat ask again', async () => {
      const approved = aRequest({ status: 'APPROVED', decidedAt: now });
      const { repository, service } = setup(anEvent(), [approved]);
      repository.getSeatStatus.mockResolvedValue('CANCELLED');

      await expect(
        service.getMyRequestState(user, 'e1', now),
      ).resolves.toMatchObject({
        request: approved,
        violations: [],
        seat: 'CANCELLED',
        cancelViolations: ['NO_SEAT'],
      });
    });
  });

  describe('cancelMySeat', () => {
    const message = 'Onemocněl jsem, promiňte.';

    it('gives the seat back and tells the organizers why', async () => {
      const event = anEvent({ hasSeat: true });
      const { repository, notifications, service } = setup(event);
      repository.cancelSeat.mockResolvedValue({
        freeSpotsBefore: 2,
        freeSpotsAfter: 3,
      });

      await service.cancelMySeat(user, 'e1', message, now);

      expect(repository.cancelSeat).toHaveBeenCalledWith({
        eventId: 'e1',
        userId: 'u1',
        message,
        at: now,
      });
      expect(notifications.notifyParticipantCancelled).toHaveBeenCalledWith({
        event,
        participant: user,
        message,
      });
    });

    // The event module decides whether it went from full to free, and
    // leaves out whoever gave the seat back.
    it('hands the free seats before and after to the watchers', async () => {
      const { repository, events, service } = setup(
        anEvent({ hasSeat: true, freeSpots: 0 }),
      );
      const change = { freeSpotsBefore: 0, freeSpotsAfter: 1 };
      repository.cancelSeat.mockResolvedValue(change);

      await service.cancelMySeat(user, 'e1', message, now);

      expect(events.fillFreedSpots).toHaveBeenCalledWith(
        'e1',
        change,
        user,
        now,
      );
    });

    it.each([
      ['no seat', anEvent(), ['NO_SEAT']],
      [
        'an event that started',
        anEvent({ hasSeat: true, startAt: now }),
        ['EVENT_STARTED'],
      ],
      [
        'a cancelled event',
        anEvent({ hasSeat: true, status: 'CANCELLED' }),
        ['EVENT_CANCELLED'],
      ],
    ])('refuses with %s, and tells nobody', async (_, event, violations) => {
      const { repository, notifications, service } = setup(event);

      await expect(
        violationsOf(service.cancelMySeat(user, 'e1', message, now)),
      ).resolves.toEqual(violations);
      expect(repository.cancelSeat).not.toHaveBeenCalled();
      expect(notifications.notifyParticipantCancelled).not.toHaveBeenCalled();
    });

    it('refuses when the event started after it was read', async () => {
      const { repository, notifications, service } = setup(
        anEvent({ hasSeat: true }),
      );
      repository.cancelSeat.mockResolvedValue('EVENT_STARTED');

      await expect(
        violationsOf(service.cancelMySeat(user, 'e1', message, now)),
      ).resolves.toEqual(['EVENT_STARTED']);
      expect(notifications.notifyParticipantCancelled).not.toHaveBeenCalled();
    });

    it('frees no seat for the watchers when it was refused', async () => {
      const { repository, events, service } = setup(anEvent({ hasSeat: true }));
      repository.cancelSeat.mockResolvedValue('NO_SEAT');

      await expect(
        service.cancelMySeat(user, 'e1', message, now),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(events.fillFreedSpots).not.toHaveBeenCalled();
    });

    it('answers 404 for an event that is not public', async () => {
      const { service } = setup(null);

      await expect(
        service.cancelMySeat(user, 'e1', message, now),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // The seats a block cancelled may free one on a full event.
  describe('detachBlockedPair', () => {
    it('hands every event where a seat went to the watchers, naming nobody', async () => {
      const { repository, events, service } = setup();
      repository.detachBlockedPair.mockResolvedValue([
        { eventId: 'e1', freeSpotsBefore: 0, freeSpotsAfter: 1 },
        { eventId: 'e2', freeSpotsBefore: 3, freeSpotsAfter: 4 },
      ]);

      await service.detachBlockedPair('a', 'b', now);

      expect(repository.detachBlockedPair).toHaveBeenCalledWith('a', 'b', now);
      expect(events.fillFreedSpots).toHaveBeenCalledWith(
        'e1',
        { freeSpotsBefore: 0, freeSpotsAfter: 1 },
        null,
        now,
      );
      expect(events.fillFreedSpots).toHaveBeenCalledWith(
        'e2',
        { freeSpotsBefore: 3, freeSpotsAfter: 4 },
        null,
        now,
      );
    });
  });

  // What the "Zajímá mě" list asks before letting someone watch.
  describe('getJoinViolations', () => {
    it('says why the person may not ask to join, as on the detail', async () => {
      const { service } = setup(anEvent({ freeSpots: 0 }), [
        aRequest({ status: 'PENDING' }),
      ]);

      await expect(service.getJoinViolations(user, 'e1', now)).resolves.toEqual(
        { violations: ['ALREADY_REQUESTED'], isFull: true },
      );
    });

    it('says an event with a free seat is not full', async () => {
      const { service } = setup(anEvent({ freeSpots: 1 }));

      await expect(service.getJoinViolations(user, 'e1', now)).resolves.toEqual(
        { violations: [], isFull: false },
      );
    });

    // A free seat goes to the substitutes waiting first.
    it('says an event is full while substitutes wait for a free seat', async () => {
      const { service } = setup(anEvent({ freeSpots: 1, substituteCount: 1 }));

      await expect(service.getJoinViolations(user, 'e1', now)).resolves.toEqual(
        { violations: [], isFull: true },
      );
    });

    it('is null for an event the person may not see', async () => {
      const { repository, service } = setup(null);

      await expect(
        service.getJoinViolations(user, 'e1', now),
      ).resolves.toBeNull();
      expect(repository.getRequestsOf).not.toHaveBeenCalled();
    });
  });

  // ADR-0051.
  describe('leaveSubstitutes', () => {
    it('lets a substitute leave, telling nobody', async () => {
      const { repository, notifications, events, service } = setup(
        anEvent({ freeSpots: 0, isSubstitute: true }),
      );
      repository.leaveSubstitutes.mockResolvedValue(null);

      await service.leaveSubstitutes(user, 'e1', now);

      expect(repository.leaveSubstitutes).toHaveBeenCalledWith({
        eventId: 'e1',
        userId: 'u1',
        at: now,
      });
      expect(notifications.notifyParticipantCancelled).not.toHaveBeenCalled();
      // No seat was freed.
      expect(events.fillFreedSpots).not.toHaveBeenCalled();
    });

    it('refuses someone who is no substitute', async () => {
      const { repository, service } = setup();

      await expect(
        violationsOf(service.leaveSubstitutes(user, 'e1', now)),
      ).resolves.toEqual(['NOT_SUBSTITUTE']);
      expect(repository.leaveSubstitutes).not.toHaveBeenCalled();
    });

    it('refuses once the event has started', async () => {
      const { service } = setup(anEvent({ isSubstitute: true }));

      await expect(
        violationsOf(
          service.leaveSubstitutes(
            user,
            'e1',
            new Date('2030-01-01T19:00:00Z'),
          ),
        ),
      ).resolves.toEqual(['EVENT_STARTED']);
    });

    // Promoted between the read and the write.
    it('refuses when the place went meanwhile', async () => {
      const { repository, service } = setup(anEvent({ isSubstitute: true }));
      repository.leaveSubstitutes.mockResolvedValue('NOT_SUBSTITUTE');

      await expect(
        violationsOf(service.leaveSubstitutes(user, 'e1', now)),
      ).resolves.toEqual(['NOT_SUBSTITUTE']);
    });
  });

  // ADR-0051.
  describe('moveSubstitute', () => {
    const organizer = { id: 'organizer' } as Identity;

    it('lets an organizer move a substitute', async () => {
      const { repository, service } = setup();
      repository.moveSubstitute.mockResolvedValue(null);

      await service.moveSubstitute(organizer, 'e1', 'p1', 1, now);

      expect(repository.moveSubstitute).toHaveBeenCalledWith({
        eventId: 'e1',
        substituteId: 'p1',
        position: 1,
        at: now,
      });
    });

    it('answers 404 to someone who does not organize the event', async () => {
      const { repository, service } = setup();

      await expect(
        service.moveSubstitute(user, 'e1', 'p1', 1, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.moveSubstitute).not.toHaveBeenCalled();
    });

    it('answers 404 for no such substitute', async () => {
      const { repository, service } = setup();
      repository.moveSubstitute.mockResolvedValue('NOT_SUBSTITUTE');

      await expect(
        service.moveSubstitute(organizer, 'e1', 'p1', 1, now),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it.each<[string, Partial<EventSeatFacts>, string]>([
      ['hidden', { isHidden: true }, 'EVENT_HIDDEN'],
      ['cancelled', { status: 'CANCELLED' }, 'EVENT_CANCELLED'],
    ])('refuses on an event that is %s', async (_, change, violation) => {
      const { repository, service } = setup(anEvent(change));

      await expect(
        violationsOf(service.moveSubstitute(organizer, 'e1', 'p1', 1, now)),
      ).resolves.toEqual([violation]);
      expect(repository.moveSubstitute).not.toHaveBeenCalled();
    });
  });

  describe('withdrawMyRequest', () => {
    it('withdraws the pending request', async () => {
      const { repository, service } = setup();
      repository.withdrawPending.mockResolvedValue(true);

      await service.withdrawMyRequest(user, 'e1', now);
      expect(repository.withdrawPending).toHaveBeenCalledWith('e1', 'u1', now);
    });

    it('withdraws it even once the event is no longer public', async () => {
      const { repository, events, service } = setup(null);
      repository.withdrawPending.mockResolvedValue(true);

      await expect(
        service.withdrawMyRequest(user, 'e1', now),
      ).resolves.toBeUndefined();
      expect(events.getVisibleEventSeatFacts).not.toHaveBeenCalled();
    });

    it('answers 404 when nothing is pending', async () => {
      const { repository, service } = setup();
      repository.withdrawPending.mockResolvedValue(false);

      await expect(
        service.withdrawMyRequest(user, 'e1', now),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('for the organizer', () => {
    const organizer = { id: 'organizer' } as Identity;
    const page = { limit: 20, offset: 0 };

    describe('getPendingRequests', () => {
      it('lists the waiting requests of the event', async () => {
        const { repository, events, service } = setup();
        const pending: PendingRequestPage = {
          items: [{ ...aRequest(), applicant: profile }],
          total: 1,
        };
        repository.getPendingRequests.mockResolvedValue(pending);

        await expect(
          service.getPendingRequests(organizer, 'e1', page),
        ).resolves.toEqual(pending);
        expect(events.getOrganizedEvent).toHaveBeenCalledWith('e1', organizer);
        expect(repository.getPendingRequests).toHaveBeenCalledWith(
          'e1',
          page,
          [],
        );
      });

      it('lets a co-organizer see them too', async () => {
        const { repository, service } = setup(
          anEvent({ organizerIds: ['organizer', 'co'] }),
        );
        repository.getPendingRequests.mockResolvedValue({
          items: [],
          total: 0,
        });

        await expect(
          service.getPendingRequests({ id: 'co' } as Identity, 'e1', page),
        ).resolves.toEqual({ items: [], total: 0 });
      });

      // Nobody learns who asked to join someone else's event.
      it('answers 404 to someone who does not organize the event', async () => {
        const { repository, service } = setup();

        await expect(
          service.getPendingRequests(user, 'e1', page),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(repository.getPendingRequests).not.toHaveBeenCalled();
      });

      it('answers 404 for an event that does not exist', async () => {
        const { service } = setup(null);

        await expect(
          service.getPendingRequests(organizer, 'e1', page),
        ).rejects.toBeInstanceOf(NotFoundException);
      });
    });

    describe('getDecidedRequests', () => {
      it.each(['REJECTED', 'WITHDRAWN'] as const)(
        'lists the %s requests of the event',
        async (status) => {
          const { repository, events, service } = setup();
          const decided = {
            items: [
              {
                id: 'r1',
                status,
                userId: 'u2',
                message: null,
                changedAt: now,
                applicant: profile,
              },
            ],
            total: 1,
          };
          repository.getDecidedRequests.mockResolvedValue(decided);

          await expect(
            service.getDecidedRequests(organizer, 'e1', status, page),
          ).resolves.toEqual(decided);
          expect(events.getOrganizedEvent).toHaveBeenCalledWith(
            'e1',
            organizer,
          );
          expect(repository.getDecidedRequests).toHaveBeenCalledWith(
            'e1',
            status,
            page,
            [],
          );
        },
      );

      // Nobody learns who goes to someone else's event.
      it('answers 404 to someone who does not organize the event', async () => {
        const { repository, service } = setup();

        await expect(
          service.getDecidedRequests(user, 'e1', 'REJECTED', page),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(repository.getDecidedRequests).not.toHaveBeenCalled();
      });
    });

    describe('getParticipants', () => {
      it.each(['APPROVED', 'CANCELLED'] as const)(
        'lists the %s seats of the event',
        async (status) => {
          const { repository, events, premium, service } = setup();
          const seat = (userId: string): ParticipantRecord => ({
            id: `p-${userId}`,
            status,
            userId,
            message: null,
            changedAt: now,
            substitutePosition: null,
            asksAgain: false,
            attended: null,
            person: profile,
          });
          repository.getParticipants.mockResolvedValue({
            items: [seat('u1'), seat('u2')],
            total: 2,
          });
          // ADR-0041: the badge by the avatar, asked for the whole page at once.
          premium.premiumAmong.mockResolvedValue(new Set(['u2']));

          await expect(
            service.getParticipants(organizer, 'e1', status, page),
          ).resolves.toEqual({
            items: [
              { ...seat('u1'), isPremium: false },
              { ...seat('u2'), isPremium: true },
            ],
            total: 2,
          });
          expect(premium.premiumAmong).toHaveBeenCalledWith(['u1', 'u2']);
          expect(events.getOrganizedEvent).toHaveBeenCalledWith(
            'e1',
            organizer,
          );
          expect(repository.getParticipants).toHaveBeenCalledWith(
            'e1',
            status,
            page,
            [],
          );
        },
      );

      // Nobody learns who goes to someone else's event, nor why they left.
      it('answers 404 to someone who does not organize the event', async () => {
        const { repository, service } = setup();

        await expect(
          service.getParticipants(user, 'e1', 'CANCELLED', page),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(repository.getParticipants).not.toHaveBeenCalled();
      });
    });

    // ADR-0056.
    describe('setAttendance', () => {
      const startsAt = (startAt: Date, status = 'PUBLISHED') => {
        const context = setup();
        context.events.getManagedEvent.mockResolvedValue({
          status,
          startAt,
        } as never);
        context.repository.setAttendance.mockResolvedValue(true);
        return context;
      };
      const earlier = new Date(now.getTime() - 1000);
      const later = new Date(now.getTime() + 1000);

      it('saves the mark once the event started', async () => {
        const { repository, service } = startsAt(earlier);

        await service.setAttendance(organizer, 'e1', 'p1', false, now);

        expect(repository.setAttendance).toHaveBeenCalledWith(
          'e1',
          'p1',
          false,
          [],
        );
      });

      it.each([
        [later, 'PUBLISHED', 'EVENT_NOT_STARTED'],
        [earlier, 'CANCELLED', 'EVENT_CANCELLED'],
        [earlier, 'NOT_HELD', 'EVENT_NOT_HELD'],
        [earlier, 'DRAFT', 'EVENT_NOT_PUBLISHED'],
      ])('refuses a start at %s on a %s event', async (at, status, code) => {
        const { repository, service } = startsAt(at, status);

        await expect(
          violationsOf(service.setAttendance(organizer, 'e1', 'p1', true, now)),
        ).resolves.toEqual([code]);
        expect(repository.setAttendance).not.toHaveBeenCalled();
      });

      it('answers 404 for a seat the event does not have', async () => {
        const { repository, service } = startsAt(earlier);
        repository.setAttendance.mockResolvedValue(false);

        await expect(
          service.setAttendance(organizer, 'e1', 'p2', true, now),
        ).rejects.toBeInstanceOf(NotFoundException);
      });
    });

    describe('approveRequest', () => {
      it('approves the waiting request with the message', async () => {
        const { repository, service } = setup();
        repository.getRequest.mockResolvedValue(aRequest());
        const approved = aRequest({
          status: 'APPROVED',
          decidedAt: now,
          decisionMessage: 'Vítej',
        });
        repository.approvePending.mockResolvedValue({
          request: approved,
          joined: 'SEAT',
        });

        await expect(
          service.approveRequest(organizer, 'e1', 'r1', 'Vítej', now),
        ).resolves.toEqual(approved);
        expect(repository.approvePending).toHaveBeenCalledWith({
          eventId: 'e1',
          requestId: 'r1',
          message: 'Vítej',
          decidedById: organizer.id,
          at: now,
        });
      });

      // ADR-0015: the applicant hears the outcome.
      it('tells the applicant about the approval', async () => {
        const { repository, notifications, service } = setup();
        repository.getRequest.mockResolvedValue(aRequest());
        const approved = aRequest({ status: 'APPROVED', decidedAt: now });
        repository.approvePending.mockResolvedValue({
          request: approved,
          joined: 'SEAT',
        });

        await service.approveRequest(organizer, 'e1', 'r1', undefined, now);

        expect(
          notifications.notifyParticipationRequestDecided,
        ).toHaveBeenCalledWith({
          event: anEvent(),
          request: approved,
          decision: 'APPROVED',
          decidedBy: organizer,
          asSubstitute: false,
        });
      });

      // ADR-0051: approved on a full event, the applicant waits for a seat.
      it('tells the applicant an approval on a full event made them a substitute', async () => {
        const full = anEvent({ freeSpots: 0 });
        const { repository, notifications, service } = setup(full);
        repository.getRequest.mockResolvedValue(aRequest());
        const approved = aRequest({ status: 'APPROVED', decidedAt: now });
        repository.approvePending.mockResolvedValue({
          request: approved,
          joined: 'SUBSTITUTE',
        });

        await service.approveRequest(organizer, 'e1', 'r1', undefined, now);

        expect(
          notifications.notifyParticipationRequestDecided,
        ).toHaveBeenCalledWith(expect.objectContaining({ asSubstitute: true }));
      });

      it('moves up the substitutes left waiting next to free seats', async () => {
        const { repository, events, service } = setup(
          anEvent({ freeSpots: 8, substituteCount: 1 }),
        );
        repository.getRequest.mockResolvedValue(aRequest());
        repository.approvePending.mockResolvedValue({
          request: aRequest({ status: 'APPROVED', decidedAt: now }),
          joined: 'SEAT',
        });

        await service.approveRequest(organizer, 'e1', 'r1', undefined, now);

        expect(events.fillFreedSpots).toHaveBeenCalledWith(
          'e1',
          null,
          null,
          now,
        );
      });

      it('tells nobody when the approval was refused', async () => {
        const { repository, notifications, service } = setup();
        repository.getRequest.mockResolvedValue(aRequest());
        repository.approvePending.mockResolvedValue('EVENT_FULL');

        await violationsOf(
          service.approveRequest(organizer, 'e1', 'r1', undefined, now),
        );

        expect(
          notifications.notifyParticipationRequestDecided,
        ).not.toHaveBeenCalled();
      });

      it('refuses a full event without substitutes before taking the seat', async () => {
        const { repository, service } = setup(
          anEvent({ freeSpots: 0, allowsSubstitutes: false }),
        );
        repository.getRequest.mockResolvedValue(aRequest());

        await expect(
          violationsOf(
            service.approveRequest(organizer, 'e1', 'r1', undefined, now),
          ),
        ).resolves.toEqual(['EVENT_FULL']);
        expect(repository.approvePending).not.toHaveBeenCalled();
      });

      it('refuses once the event has started', async () => {
        const { repository, service } = setup(anEvent({ startAt: now }));
        repository.getRequest.mockResolvedValue(aRequest());

        await expect(
          violationsOf(
            service.approveRequest(organizer, 'e1', 'r1', undefined, now),
          ),
        ).resolves.toEqual(['EVENT_STARTED']);
        expect(repository.approvePending).not.toHaveBeenCalled();
      });

      // Another organizer took the last seat, the applicant withdrew, or got a
      // seat another way, between the read and the write.
      it.each(['EVENT_FULL', 'NOT_PENDING', 'APPLICANT_HAS_SEAT'] as const)(
        'refuses with %s when it changed meanwhile',
        async (violation) => {
          const { repository, service } = setup();
          repository.getRequest.mockResolvedValue(aRequest());
          repository.approvePending.mockResolvedValue(violation);

          await expect(
            violationsOf(
              service.approveRequest(organizer, 'e1', 'r1', undefined, now),
            ),
          ).resolves.toEqual([violation]);
        },
      );

      it('answers 404 for a request that is not on the event', async () => {
        const { repository, service } = setup();
        repository.getRequest.mockResolvedValue(null);

        await expect(
          service.approveRequest(organizer, 'e1', 'r1', undefined, now),
        ).rejects.toBeInstanceOf(NotFoundException);
      });

      it('answers 404 to someone who does not organize the event', async () => {
        const { repository, service } = setup();

        await expect(
          service.approveRequest(user, 'e1', 'r1', undefined, now),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(repository.getRequest).not.toHaveBeenCalled();
      });
    });

    describe('rejectRequest', () => {
      it('rejects the waiting request with the message', async () => {
        const { repository, service } = setup();
        repository.getRequest.mockResolvedValue(aRequest());
        const rejected = aRequest({
          status: 'REJECTED',
          decidedAt: now,
          decisionMessage: 'Plno',
        });
        repository.rejectPending.mockResolvedValue(rejected);

        await expect(
          service.rejectRequest(organizer, 'e1', 'r1', 'Plno', now),
        ).resolves.toEqual(rejected);
        expect(repository.rejectPending).toHaveBeenCalledWith({
          eventId: 'e1',
          requestId: 'r1',
          message: 'Plno',
          decidedById: organizer.id,
          at: now,
        });
      });

      // ADR-0015: the applicant hears the outcome, with the message.
      it('tells the applicant about the rejection', async () => {
        const { repository, notifications, service } = setup();
        repository.getRequest.mockResolvedValue(aRequest());
        const rejected = aRequest({
          status: 'REJECTED',
          decidedAt: now,
          decisionMessage: 'Plno',
        });
        repository.rejectPending.mockResolvedValue(rejected);

        await service.rejectRequest(organizer, 'e1', 'r1', 'Plno', now);

        expect(
          notifications.notifyParticipationRequestDecided,
        ).toHaveBeenCalledWith({
          event: anEvent(),
          request: rejected,
          decision: 'REJECTED',
          decidedBy: organizer,
        });
      });

      it('rejects on a full event too', async () => {
        const { repository, service } = setup(anEvent({ freeSpots: 0 }));
        repository.getRequest.mockResolvedValue(aRequest());
        repository.rejectPending.mockResolvedValue(
          aRequest({ status: 'REJECTED', decidedAt: now }),
        );

        await expect(
          service.rejectRequest(organizer, 'e1', 'r1', undefined, now),
        ).resolves.toMatchObject({ status: 'REJECTED' });
      });

      it('refuses a request that was already decided', async () => {
        const { repository, service } = setup();
        repository.getRequest.mockResolvedValue(
          aRequest({ status: 'WITHDRAWN', decidedAt: now }),
        );

        await expect(
          violationsOf(
            service.rejectRequest(organizer, 'e1', 'r1', undefined, now),
          ),
        ).resolves.toEqual(['NOT_PENDING']);
        expect(repository.rejectPending).not.toHaveBeenCalled();
      });

      it('refuses when it stopped waiting meanwhile', async () => {
        const { repository, service } = setup();
        repository.getRequest.mockResolvedValue(aRequest());
        repository.rejectPending.mockResolvedValue(null);

        await expect(
          violationsOf(
            service.rejectRequest(organizer, 'e1', 'r1', undefined, now),
          ),
        ).resolves.toEqual(['NOT_PENDING']);
      });

      it('answers 404 to someone who does not organize the event', async () => {
        const { repository, service } = setup();

        await expect(
          service.rejectRequest(user, 'e1', 'r1', undefined, now),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(repository.rejectPending).not.toHaveBeenCalled();
      });
    });
  });
});
