import { Notification } from '@/modules/notification/domain/notification';
import { NotificationRepository } from '@/modules/notification/repositories/notification.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { Logger, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { NotificationEmailsService } from './notification-emails.service';
import { NotificationsService } from './notifications.service';

// Nobody is blocked here; blocks have tests of their own.
const noBlocks = (): MockProxy<UserBlockVisibility> => {
  const blocks = mock<UserBlockVisibility>();
  blocks.mutedFor.mockResolvedValue([]);
  blocks.notHearingFrom.mockResolvedValue([]);
  return blocks;
};

const user = { id: 'u1' } as Identity;
const now = new Date('2030-01-01T12:00:00Z');

const aNotification = (
  overrides: Partial<Notification> = {},
): Notification => ({
  id: 'n1',
  type: 'NEW_REQUESTS',
  payload: {},
  createdAt: now,
  readAt: null,
  recipientId: 'u1',
  actor: { id: 'u2', name: 'Honza' },
  event: { id: 'e1', title: 'Čtvrteční florbal' },
  group: null,
  friendRequest: null,
  ...overrides,
});

describe('NotificationsService', () => {
  const setup = (): {
    repository: MockProxy<NotificationRepository>;
    emails: MockProxy<NotificationEmailsService>;
    service: NotificationsService;
  } => {
    const repository = mock<NotificationRepository>();
    repository.createForRecipients.mockResolvedValue(['n1']);
    const emails = mock<NotificationEmailsService>();
    emails.queueFor.mockResolvedValue();
    return {
      repository,
      emails,
      service: new NotificationsService(repository, emails, noBlocks()),
    };
  };

  describe('the promotion of an event', () => {
    it('invites the people picked, by the organizer', async () => {
      const { repository, service } = setup();

      await service.notifyEventPromoted({
        event: { id: 'e1', startAt: now },
        activity: 'Florbal',
        city: 'Praha',
        recipientIds: ['u1', 'u2'],
        promotedBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_PROMOTED',
        recipientIds: ['u1', 'u2'],
        actorId: 'organizer',
        eventId: 'e1',
        payload: {
          startsAt: now.toISOString(),
          promotion: { activity: 'Florbal', city: 'Praha' },
        },
      });
    });

    it('takes back the waiting e-mails and keeps the bell', async () => {
      const { repository, emails, service } = setup();
      repository.findIdsOfEvent.mockResolvedValue(['n1', 'n2']);

      await service.withdrawEventPromotion({ id: 'e1' });

      expect(emails.withdrawFor).toHaveBeenCalledWith(['n1', 'n2']);
      expect(repository.deleteByIds).not.toHaveBeenCalled();
    });

    it('takes the bell too once the event is gone for the invited', async () => {
      const { repository, emails, service } = setup();
      repository.findIdsOfEvent.mockResolvedValue(['n1']);

      await service.withdrawEventPromotion({ id: 'e1' }, { isEventGone: true });

      expect(emails.withdrawFor).toHaveBeenCalledWith(['n1']);
      expect(repository.deleteByIds).toHaveBeenCalledWith(['n1']);
    });

    it('never fails the change of the event', async () => {
      const { repository, service } = setup();
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      repository.findIdsOfEvent.mockRejectedValue(new Error('down'));

      await expect(
        service.withdrawEventPromotion({ id: 'e1' }),
      ).resolves.toBeUndefined();
      error.mockRestore();
    });
  });

  // ADR-0040: the caller picked the participants; the words go along.
  describe('a message to the participants', () => {
    it('tells the people picked, with the words, and e-mails them', async () => {
      const { repository, emails, service } = setup();
      repository.createForRecipients.mockResolvedValue(['n1', 'n2']);

      await service.notifyEventMessage({
        event: { id: 'e1' },
        message: 'Vezměte si sálovky.',
        recipientIds: ['p1', 'p2', 'p1'],
        sentBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_MESSAGE',
        recipientIds: ['p1', 'p2'],
        actorId: 'organizer',
        eventId: 'e1',
        payload: { message: 'Vezměte si sálovky.' },
      });
      expect(emails.queueFor).toHaveBeenCalledWith(['n1', 'n2']);
    });

    it('never tells the one who wrote it', async () => {
      const { repository, service } = setup();

      await service.notifyEventMessage({
        event: { id: 'e1' },
        message: 'Sraz u zadního vchodu.',
        recipientIds: ['co-organizer'],
        sentBy: { id: 'co-organizer' },
      });

      expect(repository.createForRecipients).not.toHaveBeenCalled();
    });
  });

  describe('the recipient', () => {
    it('reads their own notifications, a page at a time', async () => {
      const { repository, service } = setup();
      const page = { items: [aNotification()], total: 1 };
      repository.listOf.mockResolvedValue(page);

      await expect(
        service.listMine(user, { limit: 20, offset: 0 }),
      ).resolves.toEqual(page);
      expect(repository.listOf).toHaveBeenCalledWith(
        'u1',
        { limit: 20, offset: 0 },
        {},
        [],
      );
    });

    it('passes the filter on to the repository', async () => {
      const { repository, service } = setup();
      repository.listOf.mockResolvedValue({ items: [], total: 0 });

      await service.listMine(
        user,
        { limit: 10, offset: 10 },
        { read: false, kind: 'events' },
      );

      expect(repository.listOf).toHaveBeenCalledWith(
        'u1',
        { limit: 10, offset: 10 },
        { read: false, kind: 'events' },
        [],
      );
    });

    it('marks one of their notifications read', async () => {
      const { repository, service } = setup();
      const read = aNotification({ readAt: now });
      repository.markRead.mockResolvedValue(read);

      await expect(service.markRead(user, 'n1', now)).resolves.toEqual(read);
      expect(repository.markRead).toHaveBeenCalledWith('u1', 'n1', now);
    });

    it("does not find someone else's notification", async () => {
      const { repository, service } = setup();
      repository.markRead.mockResolvedValue(null);

      await expect(service.markRead(user, 'n9', now)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('marks all of theirs read and says how many were unread', async () => {
      const { repository, service } = setup();
      repository.markAllRead.mockResolvedValue(3);

      await expect(service.markAllRead(user, undefined, now)).resolves.toBe(3);
      expect(repository.markAllRead).toHaveBeenCalledWith('u1', now, undefined);
    });

    it('marks read only the kind it is given', async () => {
      const { repository, service } = setup();
      repository.markAllRead.mockResolvedValue(1);

      await expect(service.markAllRead(user, 'groups', now)).resolves.toBe(1);
      expect(repository.markAllRead).toHaveBeenCalledWith('u1', now, 'groups');
    });
  });

  describe('a new request to join an event', () => {
    it('tells every organizer, co-organizers included', async () => {
      const { repository, service } = setup();

      await service.notifyNewParticipationRequest({
        event: { id: 'e1', organizerIds: ['organizer', 'co-organizer'] },
        applicant: { id: 'applicant' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'NEW_REQUESTS',
        recipientIds: ['organizer', 'co-organizer'],
        actorId: 'applicant',
        eventId: 'e1',
      });
    });
  });

  describe('a participant who cancelled their seat', () => {
    it('tells every organizer, with the participant’s words, and e-mails them', async () => {
      const { repository, emails, service } = setup();
      repository.createForRecipients.mockResolvedValue(['n1', 'n2']);

      await service.notifyParticipantCancelled({
        event: { id: 'e1', organizerIds: ['organizer', 'co-organizer'] },
        participant: { id: 'participant' },
        message: 'Onemocněl jsem, promiňte.',
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'PARTICIPANT_CANCELLED',
        recipientIds: ['organizer', 'co-organizer'],
        actorId: 'participant',
        eventId: 'e1',
        payload: { message: 'Onemocněl jsem, promiňte.' },
      });
      expect(emails.queueFor).toHaveBeenCalledWith(['n1', 'n2']);
    });
  });

  describe('a decided request to join an event', () => {
    it('tells the applicant the decision and the organizer’s words', async () => {
      const { repository, service } = setup();

      await service.notifyParticipationRequestDecided({
        event: { id: 'e1' },
        request: { userId: 'applicant', decisionMessage: 'Plno.' },
        decision: 'REJECTED',
        decidedBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'REQUEST_DECIDED',
        recipientIds: ['applicant'],
        actorId: 'organizer',
        eventId: 'e1',
        payload: { decision: 'REJECTED', message: 'Plno.' },
      });
    });

    // An approval carries the organizer's words too.
    it('carries the message of an approval', async () => {
      const { repository, service } = setup();

      await service.notifyParticipationRequestDecided({
        event: { id: 'e1' },
        request: { userId: 'applicant', decisionMessage: 'Vítej!' },
        decision: 'APPROVED',
        decidedBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: { decision: 'APPROVED', message: 'Vítej!' },
        }),
      );
    });

    // ADR-0051: approved on a full event, the applicant waits for a seat.
    it('says an approval made the applicant a substitute', async () => {
      const { repository, service } = setup();

      await service.notifyParticipationRequestDecided({
        event: { id: 'e1' },
        request: { userId: 'applicant', decisionMessage: null },
        decision: 'APPROVED',
        decidedBy: { id: 'organizer' },
        asSubstitute: true,
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: { decision: 'APPROVED', asSubstitute: true },
        }),
      );
    });

    it('leaves the message out when there is none', async () => {
      const { repository, service } = setup();

      await service.notifyParticipationRequestDecided({
        event: { id: 'e1' },
        request: { userId: 'applicant', decisionMessage: null },
        decision: 'APPROVED',
        decidedBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({ payload: { decision: 'APPROVED' } }),
      );
    });
  });

  describe('an edited event', () => {
    it('tells the participants what moved, but not the organizer who moved it', async () => {
      const { repository, service } = setup();

      await service.notifyEventChanged({
        event: { id: 'e1' },
        changes: ['TIME'],
        participantIds: ['p1', 'organizer', 'p2', 'p1'],
        changedBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_CHANGED',
        recipientIds: ['p1', 'p2'],
        actorId: 'organizer',
        eventId: 'e1',
        payload: { changes: ['TIME'] },
      });
    });

    it('says nothing about an edit that moved neither the time nor the place', async () => {
      const { repository, service } = setup();

      await service.notifyEventChanged({
        event: { id: 'e1' },
        changes: [],
        participantIds: ['p1'],
        changedBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).not.toHaveBeenCalled();
    });
  });

  describe('an event an administrator hid or brought back', () => {
    const people = {
      event: { id: 'e1' },
      organizerIds: ['organizer', 'co-organizer'],
      participantIds: ['p1', 'organizer'],
      applicantIds: ['a1'],
      waitlistedIds: ['w1', 'p1'],
    };

    it('tells the organizers why, the others only that it is gone', async () => {
      const { repository, service } = setup();

      await service.notifyEventHidden({ ...people, reason: 'Spam a reklama.' });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_HIDDEN',
        recipientIds: ['organizer', 'co-organizer'],
        actorId: null,
        eventId: 'e1',
        payload: { reason: 'Spam a reklama.' },
      });
      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_HIDDEN',
        recipientIds: ['p1', 'a1', 'w1'],
        actorId: null,
        eventId: 'e1',
      });
    });

    it('tells the same people it is back, with no reason', async () => {
      const { repository, service } = setup();

      await service.notifyEventRestored(people);

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_RESTORED',
        recipientIds: ['organizer', 'co-organizer'],
        actorId: null,
        eventId: 'e1',
        payload: {},
      });
      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_RESTORED',
        recipientIds: ['p1', 'a1', 'w1'],
        actorId: null,
        eventId: 'e1',
      });
    });
  });

  describe('a cancelled event', () => {
    it('tells the participants, the people still waiting and the substitutes', async () => {
      const { repository, service } = setup();

      await service.notifyEventCancelled({
        event: { id: 'e1' },
        participantIds: ['p1'],
        applicantIds: ['a1', 'p1'],
        waitlistedIds: ['s1'],
        cancelledBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_CANCELLED',
        recipientIds: ['p1', 'a1', 's1'],
        actorId: 'organizer',
        eventId: 'e1',
      });
    });

    it('writes nothing when nobody is affected', async () => {
      const { repository, service } = setup();

      await service.notifyEventCancelled({
        event: { id: 'e1' },
        participantIds: [],
        applicantIds: [],
        waitlistedIds: [],
        cancelledBy: { id: 'organizer' },
      });

      expect(repository.createForRecipients).not.toHaveBeenCalled();
    });
  });

  describe('a reminder before the start', () => {
    const occupancy = {
      occupiedSpots: 7,
      maxParticipants: 12,
      missingToMinimum: 1,
    };
    const startAt = new Date('2030-01-02T17:00:00Z');

    it('tells the organizers how full it is and the participants when it starts', async () => {
      const { repository, service } = setup();

      await service.notifyEventReminder({
        event: { id: 'e1' },
        reminder: 'DAY',
        startAt,
        organizerIds: ['organizer', 'co-organizer'],
        participantIds: ['p1', 'organizer', 'p2'],
        occupancy,
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'HOSTED_EVENT_REMINDER',
        recipientIds: ['organizer', 'co-organizer'],
        actorId: null,
        eventId: 'e1',
        payload: {
          reminder: 'DAY',
          startsAt: '2030-01-02T17:00:00.000Z',
          occupancy,
        },
      });
      // The organizer with a seat gets only their own version.
      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'EVENT_REMINDER',
        recipientIds: ['p1', 'p2'],
        actorId: null,
        eventId: 'e1',
        payload: { reminder: 'DAY', startsAt: '2030-01-02T17:00:00.000Z' },
      });
    });

    it('writes no participant reminder for an event nobody joined', async () => {
      const { repository, service } = setup();

      await service.notifyEventReminder({
        event: { id: 'e1' },
        reminder: 'TWO_HOURS',
        startAt,
        organizerIds: ['organizer'],
        participantIds: [],
        occupancy,
      });

      expect(repository.createForRecipients).toHaveBeenCalledTimes(1);
      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'HOSTED_EVENT_REMINDER' }),
      );
    });
  });

  // ADR-0027: the calls to rate an event.
  describe('notifyRatingPrompt', () => {
    const deadline = new Date('2030-01-09T19:00:00Z');

    it('writes one call to the organizer and one to each participant', async () => {
      const { repository, service } = setup();

      await service.notifyRatingPrompt({
        event: { id: 'e1' },
        prompt: 'FIRST',
        deadline,
        organizerId: 'organizer',
        participantIds: ['p1', 'p2'],
      });

      const payload = {
        prompt: 'FIRST',
        deadline: '2030-01-09T19:00:00.000Z',
      };
      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'HOSTED_RATING_PROMPT',
        recipientIds: ['organizer'],
        actorId: null,
        eventId: 'e1',
        payload,
      });
      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'RATING_PROMPT',
        recipientIds: ['p1', 'p2'],
        actorId: null,
        eventId: 'e1',
        payload,
      });
    });

    it('writes nothing to an organizer with nobody left to rate', async () => {
      const { repository, service } = setup();

      await service.notifyRatingPrompt({
        event: { id: 'e1' },
        prompt: 'LAST_CALL',
        deadline,
        organizerId: null,
        participantIds: ['p1'],
      });

      expect(repository.createForRecipients).toHaveBeenCalledTimes(1);
      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'RATING_PROMPT' }),
      );
    });
  });

  // A seat freed up on a full event.
  describe('notifySpotAvailable', () => {
    it('tells every watcher once, without naming who freed the seat', async () => {
      const { repository, emails, service } = setup();

      await service.notifySpotAvailable({
        event: { id: 'e1' },
        watcherIds: ['w1', 'w2', 'w1'],
        freedBy: { id: 'leaver' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'SPOT_AVAILABLE',
        recipientIds: ['w1', 'w2'],
        actorId: null,
        eventId: 'e1',
      });
      expect(emails.queueFor).toHaveBeenCalledWith(['n1']);
    });

    it('tells someone with a head start when the others hear', async () => {
      const { repository, service } = setup();

      await service.notifySpotAvailable({
        event: { id: 'e1' },
        watcherIds: ['w1'],
        freedBy: null,
        othersToldAt: new Date('2030-01-01T17:45:00Z'),
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SPOT_AVAILABLE',
          payload: { othersToldAt: '2030-01-01T17:45:00.000Z' },
        }),
      );
    });

    it('leaves out whoever freed the seat', async () => {
      const { repository, service } = setup();

      await service.notifySpotAvailable({
        event: { id: 'e1' },
        watcherIds: ['leaver', 'w1'],
        freedBy: { id: 'leaver' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({ recipientIds: ['w1'] }),
      );
    });

    it('writes nothing when nobody watches', async () => {
      const { repository, service } = setup();

      await service.notifySpotAvailable({
        event: { id: 'e1' },
        watcherIds: [],
        freedBy: null,
      });

      expect(repository.createForRecipients).not.toHaveBeenCalled();
    });
  });

  // ADR-0051: a substitute got a freed seat.
  describe('notifySubstitutesPromoted', () => {
    it('tells the substitutes, unnamed, and the organizers who got the seat', async () => {
      const { repository, service } = setup();

      await service.notifySubstitutesPromoted({
        event: { id: 'e1', organizerIds: ['organizer', 'co-organizer'] },
        substituteIds: ['s1', 's2'],
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'SUBSTITUTE_PROMOTED',
        recipientIds: ['s1', 's2'],
        actorId: null,
        eventId: 'e1',
      });
      for (const substituteId of ['s1', 's2']) {
        expect(repository.createForRecipients).toHaveBeenCalledWith({
          type: 'SUBSTITUTE_TOOK_SEAT',
          recipientIds: ['organizer', 'co-organizer'],
          actorId: substituteId,
          eventId: 'e1',
        });
      }
    });

    it('writes nothing when nobody moved up', async () => {
      const { repository, service } = setup();

      await service.notifySubstitutesPromoted({
        event: { id: 'e1', organizerIds: ['organizer'] },
        substituteIds: [],
      });

      expect(repository.createForRecipients).not.toHaveBeenCalled();
    });
  });

  describe('a group', () => {
    it('tells the founder and the admins about a new request', async () => {
      const { repository, service } = setup();

      await service.notifyNewMembershipRequest({
        group: { id: 'g1' },
        adminIds: ['owner', 'admin'],
        applicant: { id: 'applicant' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'NEW_REQUESTS',
        recipientIds: ['owner', 'admin'],
        actorId: 'applicant',
        groupId: 'g1',
      });
    });

    it('tells the applicant the decision', async () => {
      const { repository, service } = setup();

      await service.notifyMembershipRequestDecided({
        group: { id: 'g1' },
        request: { userId: 'applicant', decisionMessage: null },
        decision: 'APPROVED',
        decidedBy: { id: 'admin' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'REQUEST_DECIDED',
        recipientIds: ['applicant'],
        actorId: 'admin',
        groupId: 'g1',
        payload: { decision: 'APPROVED' },
      });
    });
  });

  describe('a friend request', () => {
    it('tells the recipient, linked to the request', async () => {
      const { repository, emails, service } = setup();

      await service.notifyFriendRequest({
        request: { id: 'fr1' },
        sender: { id: 'sender' },
        recipientId: 'recipient',
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'FRIEND_REQUEST',
        recipientIds: ['recipient'],
        actorId: 'sender',
        friendRequestId: 'fr1',
      });
      expect(emails.queueFor).toHaveBeenCalledWith(['n1']);
    });

    it('tells the sender the request was accepted', async () => {
      const { repository, service } = setup();

      await service.notifyFriendRequestAccepted({
        request: { id: 'fr1' },
        senderId: 'sender',
        acceptedBy: { id: 'recipient' },
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'FRIEND_REQUEST_ACCEPTED',
        recipientIds: ['sender'],
        actorId: 'recipient',
        friendRequestId: 'fr1',
      });
    });

    it('removes the notifications of a withdrawn request', async () => {
      const { repository, service } = setup();
      repository.deleteOfFriendRequest.mockResolvedValue(1);

      await service.removeFriendRequestNotifications({ id: 'fr1' });

      expect(repository.deleteOfFriendRequest).toHaveBeenCalledWith('fr1');
    });

    it('marks the notification of a decided request read', async () => {
      const { repository, service } = setup();
      repository.markReadOfFriendRequest.mockResolvedValue(1);

      await service.markFriendRequestNotificationRead(
        { id: 'recipient' },
        { id: 'fr1' },
        now,
      );

      expect(repository.markReadOfFriendRequest).toHaveBeenCalledWith(
        'recipient',
        'fr1',
        now,
      );
    });

    it('logs a failed removal instead of failing the withdrawal', async () => {
      const { repository, service } = setup();
      repository.deleteOfFriendRequest.mockRejectedValue(new Error('db down'));
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      await expect(
        service.removeFriendRequestNotifications({ id: 'fr1' }),
      ).resolves.toBeUndefined();

      expect(error).toHaveBeenCalled();
      error.mockRestore();
    });
  });

  it('logs a failed write instead of failing the change that caused it', async () => {
    const { repository, emails, service } = setup();
    repository.createForRecipients.mockRejectedValue(new Error('db down'));
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    await expect(
      service.notifyNewMembershipRequest({
        group: { id: 'g1' },
        adminIds: ['owner'],
        applicant: { id: 'applicant' },
      }),
    ).resolves.toBeUndefined();

    expect(error).toHaveBeenCalled();
    expect(emails.queueFor).not.toHaveBeenCalled();
    error.mockRestore();
  });

  // ADR-0018.
  describe('the e-mails', () => {
    it('are made of the rows just written', async () => {
      const { repository, emails, service } = setup();
      repository.createForRecipients.mockResolvedValue(['n1', 'n2']);

      await service.notifyNewParticipationRequest({
        event: { id: 'e1', organizerIds: ['organizer', 'co-organizer'] },
        applicant: { id: 'applicant' },
      });

      expect(emails.queueFor).toHaveBeenCalledWith(['n1', 'n2']);
    });

    // A request asked again right after withdrawing one.
    it('stay out when the request asks for none, the bell does not', async () => {
      const { repository, emails, service } = setup();
      repository.createForRecipients.mockResolvedValue(['n1']);

      await service.notifyNewParticipationRequest({
        event: { id: 'e1', organizerIds: ['organizer'] },
        applicant: { id: 'applicant' },
        withEmail: false,
      });

      expect(repository.createForRecipients).toHaveBeenCalled();
      expect(emails.queueFor).not.toHaveBeenCalled();
    });

    it('failing to queue leaves the notifications and the change alone', async () => {
      const { emails, service } = setup();
      emails.queueFor.mockRejectedValue(new Error('outbox down'));
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      await expect(
        service.notifyEventCancelled({
          event: { id: 'e1' },
          participantIds: ['p1'],
          applicantIds: [],
          waitlistedIds: [],
          cancelledBy: { id: 'organizer' },
        }),
      ).resolves.toBeUndefined();

      expect(error).toHaveBeenCalled();
      error.mockRestore();
    });
  });

  // ADR-0042.
  describe("the owner's premium", () => {
    it('tells only the owner, with until when premium runs', async () => {
      const { repository, emails, service } = setup();

      await service.notifyPremium({
        type: 'PREMIUM_RENEWAL_FAILED',
        owner: { id: 'u1' },
        premiumUntil: new Date('2030-02-15T12:00:00Z'),
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith({
        type: 'PREMIUM_RENEWAL_FAILED',
        recipientIds: ['u1'],
        actorId: null,
        payload: { premiumUntil: '2030-02-15T12:00:00.000Z' },
      });
      expect(emails.queueFor).toHaveBeenCalledWith(['n1']);
    });

    it('carries nothing for a new card', async () => {
      const { repository, service } = setup();

      await service.notifyPremium({
        type: 'PREMIUM_CARD_CHANGED',
        owner: { id: 'u1' },
        premiumUntil: null,
      });

      expect(repository.createForRecipients).toHaveBeenCalledWith(
        expect.objectContaining({ payload: {} }),
      );
    });

    it('never throws, the payment is decided already', async () => {
      const { repository, service } = setup();
      repository.createForRecipients.mockRejectedValue(new Error('db'));

      await expect(
        service.notifyPremium({
          type: 'PREMIUM_PAID',
          owner: { id: 'u1' },
          premiumUntil: null,
        }),
      ).resolves.toBeUndefined();
    });
  });
});
