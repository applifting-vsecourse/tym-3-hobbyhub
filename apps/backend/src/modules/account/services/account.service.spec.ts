import {
  DeletionBlocker,
  DeletionPlan,
  OpenPayment,
  OrganizedEvent,
  OwnedGroup,
} from '@/modules/account/domain/account';
import { AccountExport } from '@/modules/account/domain/account-export';
import { AccountRepository } from '@/modules/account/repositories/account.repository';
import { EventsService } from '@/modules/event/services/events.service';
import { Identity } from '@/shared/auth/domain/identity';
import { BetterAuth } from '@/shared/auth/providers/better-auth.provider';
import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { APIError } from 'better-auth/api';
import { strFromU8, unzipSync } from 'fflate';
import { mock, MockProxy } from 'jest-mock-extended';
import { AccountService } from './account.service';

// ADR-0036.

const NOW = new Date('2030-01-10T12:00:00Z');
const HOUR = 3600 * 1000;
const user = new Identity('u1', 'jana@example.com', 'jana', true);
const headers = { cookie: 'session=abc' };

const upcoming: OrganizedEvent = {
  id: 'e1',
  title: 'Florbal',
  status: 'PUBLISHED',
  startAt: new Date(NOW.getTime() + 24 * HOUR),
  endAt: new Date(NOW.getTime() + 26 * HOUR),
  coOrganizerIds: [],
};
const past: OrganizedEvent = {
  ...upcoming,
  id: 'e0',
  status: 'FINISHED',
  startAt: new Date(NOW.getTime() - 48 * HOUR),
  endAt: new Date(NOW.getTime() - 46 * HOUR),
};
const sharedGroup: OwnedGroup = {
  id: 'g1',
  name: 'Florbalisté',
  status: 'ACTIVE',
  adminIds: ['u4'],
  otherMemberCount: 2,
};

describe('AccountService', () => {
  const setup = ({
    hasPassword = true,
    events = [] as OrganizedEvent[],
    groups = [] as OwnedGroup[],
    openPayments = [] as OpenPayment[],
    passwordOk = true,
    passwordError = undefined as Error | undefined,
  } = {}): {
    repository: MockProxy<AccountRepository>;
    events: MockProxy<EventsService>;
    decided: { plan?: DeletionPlan; blockers?: DeletionBlocker[] };
    verifyPassword: jest.Mock;
    service: AccountService;
  } => {
    const repository = mock<AccountRepository>();
    repository.hasPassword.mockResolvedValue(hasPassword);
    repository.upcomingSeatEventIds.mockResolvedValue([]);
    repository.organizedEvents.mockResolvedValue(events);
    repository.ownedGroups.mockResolvedValue(groups);
    repository.openPayments.mockResolvedValue(openPayments);
    // The repository decides inside its transaction; the mock plays it with
    // the facts above and remembers what the service decided.
    const decided: { plan?: DeletionPlan; blockers?: DeletionBlocker[] } = {};
    repository.deleteAccount.mockImplementation((_userId, decide) => {
      const decision = decide({ events, groups, openPayments });
      if ('blockers' in decision) {
        decided.blockers = decision.blockers;
        return Promise.resolve(decision.blockers);
      }
      decided.plan = decision.plan;
      return Promise.resolve([]);
    });
    const verifyPassword = jest.fn(() =>
      passwordOk
        ? Promise.resolve({ status: true })
        : Promise.reject(
            passwordError ??
              APIError.from('BAD_REQUEST', {
                code: 'INVALID_PASSWORD',
                message: 'Invalid password',
              }),
          ),
    );
    const betterAuth = { api: { verifyPassword } } as unknown as BetterAuth;
    const eventsService = mock<EventsService>();
    return {
      repository,
      events: eventsService,
      decided,
      verifyPassword,
      service: new AccountService(repository, betterAuth, eventsService),
    };
  };

  describe('exportZip', () => {
    it('zips one CSV per area of the session user', async () => {
      const { repository, service } = setup();
      const data: AccountExport = {
        profile: [{ field: 'nickname', value: 'jana' }],
        groups: [],
        events: [],
        ratings: [],
        subscription: [],
        texts: [{ kind: 'BIO', about: null, date: null, text: 'Hraju rád.' }],
      };
      repository.exportOf.mockResolvedValue(data);

      const files = unzipSync(await service.exportZip(user));

      expect(repository.exportOf).toHaveBeenCalledWith('u1');
      expect(Object.keys(files).sort()).toEqual([
        'events.csv',
        'groups.csv',
        'profile.csv',
        'ratings.csv',
        'subscription.csv',
        'texts.csv',
      ]);
      expect(strFromU8(files['texts.csv'])).toContain('Hraju rád.');
    });
  });

  describe('deletionCheck', () => {
    it('asks for the password and lists what blocks the deletion', async () => {
      const { service } = setup({ events: [upcoming, past] });
      await expect(service.deletionCheck(user, NOW)).resolves.toEqual({
        method: 'PASSWORD',
        blockers: [
          {
            kind: 'EVENT',
            id: 'e1',
            name: 'Florbal',
            startAt: upcoming.startAt,
          },
        ],
      });
    });

    it('asks a Google-only account for the word', async () => {
      const { service } = setup({ hasPassword: false });
      await expect(service.deletionCheck(user, NOW)).resolves.toMatchObject({
        method: 'CONFIRMATION_WORD',
      });
    });
  });

  describe('deleteAccount', () => {
    it('deletes the account after the right password, with the plan', async () => {
      const { decided, repository, verifyPassword, service } = setup({
        events: [past],
        groups: [sharedGroup],
      });

      await service.deleteAccount(
        user,
        { password: 'tajne-heslo' },
        headers,
        NOW,
      );

      expect(verifyPassword).toHaveBeenCalledWith(
        expect.objectContaining({ body: { password: 'tajne-heslo' } }),
      );
      expect(repository.deleteAccount).toHaveBeenCalledWith(
        'u1',
        expect.any(Function),
        NOW,
      );
      expect(decided.plan).toEqual({
        eventHandovers: [],
        eventIdsToDelete: ['e0'],
        groupHandovers: [{ groupId: 'g1', newOwnerId: 'u4' }],
        groupIdsToDelete: [],
      });
    });

    it('refuses a wrong password and deletes nothing', async () => {
      const { repository, service } = setup({ passwordOk: false });

      await expect(
        service.deleteAccount(user, { password: 'spatne' }, headers, NOW),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ violations: ['WRONG_PASSWORD'] }),
      });
      expect(repository.deleteAccount).not.toHaveBeenCalled();
    });

    it('does not count a failed check as a wrong try, and passes the error on', async () => {
      const { service } = setup({
        passwordOk: false,
        passwordError: new Error('database is down'),
      });
      for (let i = 0; i < 6; i++) {
        await expect(
          service.deleteAccount(user, { password: 'spravne' }, headers, NOW),
        ).rejects.toThrow('database is down');
      }
    });

    it('refuses an account with a password that sends none', async () => {
      const { verifyPassword, service } = setup();
      await expect(
        service.deleteAccount(user, { confirmation: 'SMAZAT' }, headers, NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(verifyPassword).not.toHaveBeenCalled();
    });

    it('answers a session that has expired with its own status, not a 500', async () => {
      const { service } = setup({
        passwordOk: false,
        passwordError: APIError.from('UNAUTHORIZED', {
          code: 'UNAUTHORIZED',
          message: 'Unauthorized',
        }) as unknown as Error,
      });

      const error = await service
        .deleteAccount(user, { password: 'tajne-heslo' }, headers, NOW)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(401);
    });

    it('stops guessing after five wrong passwords', async () => {
      const { verifyPassword, service } = setup({ passwordOk: false });
      for (let i = 0; i < 5; i++) {
        await expect(
          service.deleteAccount(
            user,
            { password: `zkouska${i}` },
            headers,
            NOW,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
      const error = await service
        .deleteAccount(user, { password: 'dalsi' }, headers, NOW)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect(verifyPassword).toHaveBeenCalledTimes(5);
    });

    // ADR-0051.
    it('gives the seats of the deleted person to the substitutes', async () => {
      const { repository, events, service } = setup();
      repository.upcomingSeatEventIds.mockResolvedValue(['e1', 'e2']);

      await service.deleteAccount(
        user,
        { password: 'tajne-heslo' },
        headers,
        NOW,
      );

      expect(repository.upcomingSeatEventIds).toHaveBeenCalledWith(
        user.id,
        NOW,
      );
      expect(events.fillFreedSpots).toHaveBeenCalledWith('e1', null, null, NOW);
      expect(events.fillFreedSpots).toHaveBeenCalledWith('e2', null, null, NOW);
    });

    it('gives no seat away when the deletion is blocked', async () => {
      const { repository, events, service } = setup({
        events: [upcoming],
      });
      repository.upcomingSeatEventIds.mockResolvedValue(['e1']);

      await expect(
        service.deleteAccount(user, { password: 'tajne-heslo' }, headers, NOW),
      ).rejects.toBeDefined();
      expect(events.fillFreedSpots).not.toHaveBeenCalled();
    });

    it('deletes a Google-only account after the word, with no password', async () => {
      const { repository, verifyPassword, service } = setup({
        hasPassword: false,
      });

      await service.deleteAccount(
        user,
        { confirmation: 'smazat' },
        headers,
        NOW,
      );

      expect(verifyPassword).not.toHaveBeenCalled();
      expect(repository.deleteAccount).toHaveBeenCalled();
    });

    it('refuses a Google-only account a wrong word', async () => {
      const { repository, service } = setup({ hasPassword: false });
      await expect(
        service.deleteAccount(user, { confirmation: 'ano' }, headers, NOW),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          violations: ['CONFIRMATION_WORD_MISMATCH'],
        }),
      });
      expect(repository.deleteAccount).not.toHaveBeenCalled();
    });

    it('refuses with the list while the person alone organizes something running', async () => {
      const { repository, service } = setup({ events: [upcoming] });

      const error = await service
        .deleteAccount(user, { password: 'tajne-heslo' }, headers, NOW)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'DELETION_BLOCKED',
        details: { blockers: [{ kind: 'EVENT', id: 'e1', name: 'Florbal' }] },
      });
      expect(repository.deleteAccount).toHaveBeenCalled();
    });

    it('refuses with the payment while one is not settled at the gateway', async () => {
      const { service } = setup({ openPayments: [{ id: 'pay1' }] });

      const error = await service
        .deleteAccount(user, { password: 'tajne-heslo' }, headers, NOW)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'DELETION_BLOCKED',
        details: {
          blockers: [{ kind: 'PAYMENT', id: 'pay1', name: 'Premium' }],
        },
      });
    });
  });
});
