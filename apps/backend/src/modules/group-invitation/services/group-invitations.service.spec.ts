import { EmailOutbox } from '@/core/email/outbox/email-outbox.interface';
import { Prisma } from '@/generated/prisma/client';
import {
  GroupInvitation,
  hashInvitationToken,
} from '@/modules/group-invitation/domain/group-invitation';
import { GroupInvitationRepository } from '@/modules/group-invitation/repositories/group-invitation.repository';
import { Group } from '@/modules/group/domain/group';
import { GroupsService } from '@/modules/group/services/groups.service';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { Config } from '@/shared/config/config.service';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { GroupInvitationsService } from './group-invitations.service';

// The e-mail as its props, so the test reads the link it carries.
jest.mock('@/core/email/render', () => ({
  renderEmail: (_component: unknown, props: object): Promise<string> =>
    Promise.resolve(JSON.stringify(props)),
}));

const now = new Date('2030-01-01T12:00:00Z');
const admin = new Identity('admin', 'admin@example.com', 'Admin', true);
const invitee = new Identity('u2', 'Petr@Example.com', 'Petr', true);

const aGroup = { id: 'g1', status: 'ACTIVE' } as Group;

const anInvitation = (
  overrides: Partial<GroupInvitation> = {},
): GroupInvitation => ({
  id: 'i1',
  groupId: 'g1',
  email: 'petr@example.com',
  status: 'PENDING',
  createdAt: now,
  expiresAt: new Date('2030-01-08T12:00:00Z'),
  ...overrides,
});

// The `violations` codes of a refused call.
const violationsOf = async (promise: Promise<unknown>): Promise<unknown> => {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(BadRequestException);
  return (
    (error as BadRequestException).getResponse() as { violations: unknown }
  ).violations;
};

type Setup = {
  service: GroupInvitationsService;
  repository: MockProxy<GroupInvitationRepository>;
  groups: MockProxy<GroupsService>;
  notifications: MockProxy<NotificationsService>;
  blocks: MockProxy<UserBlockVisibility>;
  outbox: MockProxy<EmailOutbox>;
};

const setup = (): Setup => {
  const repository = mock<GroupInvitationRepository>();
  const groups = mock<GroupsService>();
  const notifications = mock<NotificationsService>();
  const blocks = mock<UserBlockVisibility>();
  const outbox = mock<EmailOutbox>();
  const config = { frontendUrl: 'https://hobbyhub.test' } as Config;

  groups.getManagedGroup.mockResolvedValue(aGroup);
  groups.assertPublicGroup.mockResolvedValue(
    aGroup as unknown as Awaited<
      ReturnType<GroupsService['assertPublicGroup']>
    >,
  );
  groups.getMemberRole.mockResolvedValue(null);
  groups.getAdminIds.mockResolvedValue(['admin']);
  blocks.mutedFor.mockResolvedValue([]);
  repository.countSentSince.mockResolvedValue(0);
  repository.findUserIdByEmail.mockResolvedValue(null);
  // Like the database: what runs alongside runs in its transaction, and its
  // failure leaves no invitation.
  repository.replacePending.mockImplementation(async (data, options) => {
    await options?.alongside?.({} as Prisma.TransactionClient);
    return {
      kind: 'SENT',
      invitation: anInvitation({
        email: data.email,
        expiresAt: data.expiresAt,
      }),
    };
  });

  const service = new GroupInvitationsService(
    repository,
    groups,
    notifications,
    blocks,
    outbox,
    config,
  );
  return { service, repository, groups, notifications, blocks, outbox };
};

describe('GroupInvitationsService', () => {
  describe('invite', () => {
    it('sends a person found in the search an e-mail and a notification', async () => {
      const { service, repository, outbox, notifications } = setup();
      repository.findUserEmail.mockResolvedValue('Petr@Example.com');

      await service.invite(admin, 'g1', { userId: 'u2' }, now);

      const stored = repository.replacePending.mock.calls[0][0];
      expect(stored).toMatchObject({
        groupId: 'g1',
        email: 'petr@example.com',
        invitedById: 'admin',
        at: now,
        expiresAt: new Date('2030-01-08T12:00:00Z'),
      });
      const [[email]] = outbox.enqueue.mock.calls[0];
      expect(email).toMatchObject({
        kind: 'GROUP_INVITATION',
        critical: true,
        recipientId: 'u2',
        to: 'petr@example.com',
        validUntil: stored.expiresAt,
      });
      // The link carries the token whose hash was stored.
      const token = /\/groups\/g1\?invite=([\w-]+)/.exec(email.html)?.[1];
      expect(token && hashInvitationToken(token)).toBe(stored.tokenHash);
      expect(notifications.notifyGroupInvitation).toHaveBeenCalledWith({
        group: aGroup,
        inviteeId: 'u2',
        invitedBy: admin,
      });
    });

    it('sends an address without an account only the e-mail, to nobody', async () => {
      const { service, outbox, notifications } = setup();

      await service.invite(admin, 'g1', { email: ' Nova@Example.com' }, now);

      const [[email]] = outbox.enqueue.mock.calls[0];
      expect(email.to).toBe('nova@example.com');
      expect(email.recipientId).toBeUndefined();
      expect(notifications.notifyGroupInvitation).not.toHaveBeenCalled();
    });

    it('treats a typed address of an account as that account', async () => {
      const { service, repository, outbox, notifications } = setup();
      repository.findUserIdByEmail.mockResolvedValue('u2');

      await service.invite(admin, 'g1', { email: 'petr@example.com' }, now);

      expect(outbox.enqueue.mock.calls[0][0][0].recipientId).toBe('u2');
      expect(notifications.notifyGroupInvitation).toHaveBeenCalled();
    });

    it.each([
      [
        'a member',
        (s: Setup): unknown =>
          s.groups.getMemberRole.mockResolvedValue('MEMBER'),
        'IS_MEMBER',
      ],
      [
        'someone blocked either way',
        (s: Setup): unknown => s.blocks.mutedFor.mockResolvedValue(['u2']),
        'BLOCKED',
      ],
      [
        'the 51st invitation of the day',
        (s: Setup): unknown =>
          s.repository.countSentSince.mockResolvedValue(50),
        'DAILY_LIMIT',
      ],
    ])('refuses %s and sends nothing', async (_label, arrange, violation) => {
      const s = setup();
      s.repository.findUserEmail.mockResolvedValue('petr@example.com');
      arrange(s);

      expect(
        await violationsOf(
          s.service.invite(admin, 'g1', { userId: 'u2' }, now),
        ),
      ).toEqual([violation]);
      expect(s.repository.replacePending).not.toHaveBeenCalled();
      expect(s.outbox.enqueue).not.toHaveBeenCalled();
    });

    // ADR-0045: a typed address does not tell whether it has an account.
    it.each([
      [
        'a member',
        (s: Setup): unknown =>
          s.groups.getMemberRole.mockResolvedValue('MEMBER'),
      ],
      [
        'someone blocked either way',
        (s: Setup): unknown => s.blocks.mutedFor.mockResolvedValue(['u2']),
      ],
    ])(
      'answers a typed address of %s like any other, and sends nothing',
      async (_label, arrange) => {
        const s = setup();
        s.repository.findUserIdByEmail.mockResolvedValue('u2');
        arrange(s);

        await expect(
          s.service.invite(admin, 'g1', { email: 'petr@example.com' }, now),
        ).resolves.toBeUndefined();
        expect(s.repository.replacePending).not.toHaveBeenCalled();
        expect(s.outbox.enqueue).not.toHaveBeenCalled();
        expect(s.notifications.notifyGroupInvitation).not.toHaveBeenCalled();
      },
    );

    it('still tells the daily limit for a typed address', async () => {
      const s = setup();
      s.repository.countSentSince.mockResolvedValue(50);
      s.groups.getMemberRole.mockResolvedValue('MEMBER');
      s.repository.findUserIdByEmail.mockResolvedValue('u2');

      expect(
        await violationsOf(
          s.service.invite(admin, 'g1', { email: 'petr@example.com' }, now),
        ),
      ).toEqual(['DAILY_LIMIT']);
    });

    it('queues the e-mail in the transaction that replaces the invitation', async () => {
      const { service, repository, outbox } = setup();
      const tx = {} as Prisma.TransactionClient;
      repository.replacePending.mockImplementation(async (_data, options) => {
        await options?.alongside?.(tx);
        return { kind: 'SENT', invitation: anInvitation() };
      });

      await service.invite(admin, 'g1', { email: 'a@example.com' }, now);

      expect(outbox.enqueue.mock.calls[0][1]).toBe(tx);
    });

    it('counts the daily limit again under the lock, over the same 24 hours', async () => {
      const { service, repository } = setup();

      await service.invite(admin, 'g1', { email: 'a@example.com' }, now);

      const limit = repository.replacePending.mock.calls[0][1]?.dailyLimit;
      expect(limit?.since).toEqual(new Date('2029-12-31T12:00:00Z'));
      expect(limit?.isUnder(49)).toBe(true);
      expect(limit?.isUnder(50)).toBe(false);
    });

    it('refuses when concurrent invitations used up the limit meanwhile', async () => {
      const { service, repository, outbox } = setup();
      repository.replacePending.mockResolvedValue({ kind: 'DAILY_LIMIT' });

      expect(
        await violationsOf(
          service.invite(admin, 'g1', { email: 'a@example.com' }, now),
        ),
      ).toEqual(['DAILY_LIMIT']);
      expect(outbox.enqueue).not.toHaveBeenCalled();
    });

    it('answers 204 although the bell notification failed', async () => {
      const { service, repository, notifications } = setup();
      repository.findUserEmail.mockResolvedValue('petr@example.com');
      notifications.notifyGroupInvitation.mockRejectedValue(new Error('down'));

      await expect(
        service.invite(admin, 'g1', { userId: 'u2' }, now),
      ).resolves.toBeUndefined();
    });

    it('fails, and keeps the old link, when the e-mail cannot be queued', async () => {
      const { service, outbox, notifications } = setup();
      outbox.enqueue.mockRejectedValue(new Error('queue down'));

      await expect(
        service.invite(admin, 'g1', { email: 'a@example.com' }, now),
      ).rejects.toThrow('queue down');
      expect(notifications.notifyGroupInvitation).not.toHaveBeenCalled();
    });

    it('counts the daily limit over the last 24 hours', async () => {
      const { service, repository } = setup();
      await service.invite(admin, 'g1', { email: 'a@example.com' }, now);
      expect(repository.countSentSince).toHaveBeenCalledWith(
        'g1',
        new Date('2029-12-31T12:00:00Z'),
      );
    });

    it('answers "not found" for a person who does not exist', async () => {
      const { service, repository } = setup();
      repository.findUserEmail.mockResolvedValue(null);
      await expect(
        service.invite(admin, 'g1', { userId: 'nobody' }, now),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('leaves who may invite to the group module', async () => {
      const { service, groups, repository } = setup();
      groups.getManagedGroup.mockRejectedValue(new NotFoundException());
      await expect(
        service.invite(invitee, 'g1', { email: 'a@example.com' }, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.replacePending).not.toHaveBeenCalled();
    });
  });

  describe('getMyInvitation', () => {
    it('finds the invitation of the link', async () => {
      const { service, repository } = setup();
      repository.findByTokenHash.mockResolvedValue(anInvitation());

      await expect(
        service.getMyInvitation(invitee, 'g1', 'token', now),
      ).resolves.toEqual({
        state: 'VALID',
        expiresAt: new Date('2030-01-08T12:00:00Z'),
      });
      expect(repository.findByTokenHash).toHaveBeenCalledWith(
        'g1',
        hashInvitationToken('token'),
      );
    });

    it('finds the one waiting for the own address without a link', async () => {
      const { service, repository } = setup();
      repository.findPendingForEmail.mockResolvedValue(anInvitation());

      await expect(
        service.getMyInvitation(invitee, 'g1', undefined, now),
      ).resolves.toMatchObject({ state: 'VALID' });
      expect(repository.findPendingForEmail).toHaveBeenCalledWith(
        'g1',
        'petr@example.com',
        now,
      );
    });

    it('treats an unknown link as no longer valid', async () => {
      const { service, repository } = setup();
      repository.findByTokenHash.mockResolvedValue(null);

      await expect(
        service.getMyInvitation(invitee, 'g1', 'forged', now),
      ).resolves.toEqual({ state: 'INVALID', expiresAt: null });
    });

    it('tells someone else that the invitation is not theirs', async () => {
      const { service, repository } = setup();
      repository.findByTokenHash.mockResolvedValue(anInvitation());
      const other = new Identity('u3', 'jana@example.com', 'Jana', true);

      await expect(
        service.getMyInvitation(other, 'g1', 'token', now),
      ).resolves.toEqual({ state: 'NOT_FOR_YOU', expiresAt: null });
    });

    it('no longer offers it once the person and an admin are in a block', async () => {
      const { service, repository, groups, blocks } = setup();
      repository.findByTokenHash.mockResolvedValue(anInvitation());
      groups.getAdminIds.mockResolvedValue(['owner', 'admin']);
      blocks.mutedFor.mockResolvedValue(['admin']);

      await expect(
        service.getMyInvitation(invitee, 'g1', 'token', now),
      ).resolves.toEqual({ state: 'INVALID', expiresAt: null });
      expect(blocks.mutedFor).toHaveBeenCalledWith('u2');
    });
  });

  describe('accept', () => {
    it('makes the invited person a member', async () => {
      const { service, repository } = setup();
      repository.findByTokenHash.mockResolvedValue(anInvitation());
      repository.accept.mockResolvedValue('ACCEPTED');

      await service.accept(invitee, 'g1', 'token', now);

      expect(repository.accept).toHaveBeenCalledWith({
        invitationId: 'i1',
        userId: 'u2',
        at: now,
      });
    });

    // ADR-0045: a forwarded link lets nobody else in, even before the
    // invited address has an account.
    it('lets nobody accept it on another address', async () => {
      const { service, repository } = setup();
      repository.findByTokenHash.mockResolvedValue(anInvitation());
      const other = new Identity('u3', 'jana@example.com', 'Jana', true);

      expect(
        await violationsOf(service.accept(other, 'g1', 'token', now)),
      ).toEqual(['NOT_FOR_YOU']);
      expect(repository.accept).not.toHaveBeenCalled();
    });

    it.each([
      [
        'once the person and an admin are in a block',
        (s: Setup): unknown => {
          s.groups.getAdminIds.mockResolvedValue(['admin']);
          return s.blocks.mutedFor.mockResolvedValue(['admin']);
        },
        'INVALID',
      ],
      [
        'used already',
        (s: Setup): unknown =>
          s.repository.findByTokenHash.mockResolvedValue(
            anInvitation({ status: 'ACCEPTED' }),
          ),
        'INVALID',
      ],
      [
        'taken meanwhile',
        (s: Setup): unknown => s.repository.accept.mockResolvedValue('INVALID'),
        'INVALID',
      ],
      [
        'by a member',
        (s: Setup): unknown =>
          s.repository.accept.mockResolvedValue('IS_MEMBER'),
        'IS_MEMBER',
      ],
    ])('refuses an invitation %s', async (_label, arrange, violation) => {
      const s = setup();
      s.repository.findByTokenHash.mockResolvedValue(anInvitation());
      s.repository.accept.mockResolvedValue('ACCEPTED');
      arrange(s);

      expect(
        await violationsOf(s.service.accept(invitee, 'g1', 'token', now)),
      ).toEqual([violation]);
    });

    it('asks for a verified e-mail first', async () => {
      const { service, repository } = setup();
      repository.findByTokenHash.mockResolvedValue(anInvitation());
      const unverified = new Identity('u2', 'petr@example.com', 'Petr', false);

      expect(
        await violationsOf(service.accept(unverified, 'g1', 'token', now)),
      ).toEqual(['EMAIL_NOT_VERIFIED']);
      expect(repository.accept).not.toHaveBeenCalled();
    });
  });

  describe('decline', () => {
    it('declines even before the e-mail is verified', async () => {
      const { service, repository } = setup();
      repository.findPendingForEmail.mockResolvedValue(anInvitation());
      repository.decline.mockResolvedValue(true);
      const unverified = new Identity('u2', 'petr@example.com', 'Petr', false);

      await service.decline(unverified, 'g1', undefined, now);

      expect(repository.decline).toHaveBeenCalledWith({
        invitationId: 'i1',
        userId: 'u2',
        at: now,
      });
    });

    it('refuses when there is nothing to decline', async () => {
      const { service, repository } = setup();
      repository.findPendingForEmail.mockResolvedValue(null);

      expect(
        await violationsOf(service.decline(invitee, 'g1', undefined, now)),
      ).toEqual(['NONE']);
    });
  });
});
