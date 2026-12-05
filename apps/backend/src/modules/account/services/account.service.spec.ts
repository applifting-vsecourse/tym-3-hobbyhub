import { OrganizedEvent, OwnedGroup } from '@/modules/account/domain/account';
import { AccountExport } from '@/modules/account/domain/account-export';
import { AccountRepository } from '@/modules/account/repositories/account.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { BetterAuth } from '@/shared/auth/providers/better-auth.provider';
import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { strFromU8, unzipSync } from 'fflate';
import { mock, MockProxy } from 'jest-mock-extended';
import { AccountService } from './account.service';

// #307, ADR-0036.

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
    passwordOk = true,
  } = {}): {
    repository: MockProxy<AccountRepository>;
    verifyPassword: jest.Mock;
    service: AccountService;
  } => {
    const repository = mock<AccountRepository>();
    repository.hasPassword.mockResolvedValue(hasPassword);
    repository.organizedEvents.mockResolvedValue(events);
    repository.ownedGroups.mockResolvedValue(groups);
    const verifyPassword = jest.fn(() =>
      passwordOk
        ? Promise.resolve({ status: true })
        : Promise.reject(new Error('INVALID_PASSWORD')),
    );
    const betterAuth = { api: { verifyPassword } } as unknown as BetterAuth;
    return {
      repository,
      verifyPassword,
      service: new AccountService(repository, betterAuth),
    };
  };

  describe('exportZip', () => {
    it('zips one CSV per area of the session user', async () => {
      const { repository, service } = setup();
      const data: AccountExport = {
        profile: [{ field: 'nickname', value: 'jana' }],
        groups: [],
        events: [],
        texts: [{ kind: 'BIO', about: null, date: null, text: 'Hraju rád.' }],
      };
      repository.exportOf.mockResolvedValue(data);

      const files = unzipSync(await service.exportZip(user));

      expect(repository.exportOf).toHaveBeenCalledWith('u1');
      expect(Object.keys(files).sort()).toEqual([
        'events.csv',
        'groups.csv',
        'profile.csv',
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
      const { repository, verifyPassword, service } = setup({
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
      expect(repository.deleteAccount).toHaveBeenCalledWith('u1', {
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

    it('refuses an account with a password that sends none', async () => {
      const { verifyPassword, service } = setup();
      await expect(
        service.deleteAccount(user, { confirmation: 'SMAZAT' }, headers, NOW),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(verifyPassword).not.toHaveBeenCalled();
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
        blockers: [{ kind: 'EVENT', id: 'e1', name: 'Florbal' }],
      });
      expect(repository.deleteAccount).not.toHaveBeenCalled();
    });
  });
});
