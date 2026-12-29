import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  PARTNER_DECK_PAGE_SIZE,
  PARTNER_FREE_LIKES_PER_DAY,
  PartnerCard,
} from '@/modules/partner/domain/partner';
import {
  PartnerRepository,
  PartnerUserRow,
} from '@/modules/partner/repositories/partner.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { PartnerService } from './partner.service';

const now = new Date('2030-01-10T12:00:00Z');
const me = { id: 'me' } as Identity;
const home = { latitude: 50.08, longitude: 14.42 };

const meRow = (overrides: Partial<PartnerUserRow> = {}): PartnerUserRow => ({
  partnerSearchEnabledAt: new Date('2030-01-01T00:00:00Z'),
  partnerShowsGender: false,
  gender: 'MALE',
  home,
  travelRadiusKm: 25,
  ...overrides,
});

const card = { id: 'tomas', name: 'lezec_tomas' } as PartnerCard;
const candidate = { id: 'tomas', sharedCount: 2, distanceKm: 3 };

describe('PartnerService', () => {
  const setup = (
    row: PartnerUserRow = meRow(),
  ): {
    repository: MockProxy<PartnerRepository>;
    premium: MockProxy<PremiumStatus>;
    blocks: MockProxy<UserBlockVisibility>;
    notifications: MockProxy<NotificationsService>;
    service: PartnerService;
  } => {
    const repository = mock<PartnerRepository>();
    repository.findUser.mockResolvedValue(row);
    repository.countLikesSince.mockResolvedValue(1);
    repository.findCandidates.mockResolvedValue([candidate]);
    repository.loadCards.mockResolvedValue([card]);
    repository.swipe.mockResolvedValue({ kind: 'LIKED' });
    const premium = mock<PremiumStatus>();
    premium.isPremium.mockResolvedValue(false);
    premium.premiumAmong.mockResolvedValue(new Set());
    const blocks = mock<UserBlockVisibility>();
    blocks.mutedFor.mockResolvedValue(['blocked-by-me']);
    blocks.notHearingFrom.mockResolvedValue(['blocked-me', 'blocked-by-me']);
    const notifications = mock<NotificationsService>();
    return {
      repository,
      premium,
      blocks,
      notifications,
      service: new PartnerService(repository, premium, blocks, notifications),
    };
  };

  describe('settings', () => {
    it('keeps the first moment it was switched on', async () => {
      const { service, repository } = setup();
      await service.updateSettings(
        me,
        { isEnabled: true, showsGender: true },
        now,
      );
      expect(repository.updateSettings).toHaveBeenCalledWith('me', {
        enabledAt: new Date('2030-01-01T00:00:00Z'),
        showsGender: true,
      });
    });

    it('switches on now, and off forgets the moment', async () => {
      const { service, repository } = setup(
        meRow({ partnerSearchEnabledAt: null }),
      );
      await service.updateSettings(
        me,
        { isEnabled: true, showsGender: false },
        now,
      );
      expect(repository.updateSettings).toHaveBeenLastCalledWith('me', {
        enabledAt: now,
        showsGender: false,
      });
      await service.updateSettings(
        me,
        { isEnabled: false, showsGender: false },
        now,
      );
      expect(repository.updateSettings).toHaveBeenLastCalledWith('me', {
        enabledAt: null,
        showsGender: false,
      });
    });

    it('refuses showing a gender the profile does not have', async () => {
      const { service, repository } = setup(meRow({ gender: null }));
      await expect(
        service.updateSettings(me, { isEnabled: true, showsGender: true }, now),
      ).rejects.toThrow(BadRequestException);
      expect(repository.updateSettings).not.toHaveBeenCalled();
    });

    it('counts a gender switched on but deleted from the profile as hidden', async () => {
      const { service } = setup(
        meRow({ partnerShowsGender: true, gender: null }),
      );
      expect(await service.getSettings(me)).toEqual({
        isEnabled: true,
        showsGender: false,
        hasGender: false,
        hasHome: true,
      });
    });
  });

  describe('getDeck', () => {
    it('reads a page of cards without everyone a block stands between', async () => {
      const { service, repository } = setup();
      const deck = await service.getDeck(me, {}, now);
      expect(deck.cards).toEqual([{ ...card, isPremium: false }]);
      expect(deck.allowance).toEqual({
        likesLeft: PARTNER_FREE_LIKES_PER_DAY - 1,
        likesPerDay: PARTNER_FREE_LIKES_PER_DAY,
        resetsAt: new Date('2030-01-10T23:00:00Z'),
      });
      expect(repository.findCandidates).toHaveBeenCalledWith({
        viewerId: 'me',
        home,
        radiusKm: 25,
        excludedUserIds: ['blocked-by-me', 'blocked-me'],
        passesSince: new Date('2029-12-11T12:00:00Z'),
        gender: undefined,
        limit: PARTNER_DECK_PAGE_SIZE,
      });
    });

    it('marks the cards of people with premium', async () => {
      const { service, premium } = setup();
      premium.premiumAmong.mockResolvedValue(new Set(['tomas']));
      const deck = await service.getDeck(me, {}, now);
      expect(deck.cards).toEqual([{ ...card, isPremium: true }]);
      expect(premium.premiumAmong).toHaveBeenCalledWith(['tomas'], now);
    });

    it('hides a gold cover of someone whose premium ended', async () => {
      const { service, repository, premium } = setup();
      repository.loadCards.mockResolvedValue([
        { ...card, id: 'member', cover: 'premium-koruna' },
        { ...card, id: 'lapsed', cover: 'premium-koruna' },
      ]);
      premium.premiumAmong.mockResolvedValue(new Set(['member']));
      const deck = await service.getDeck(me, {}, now);
      expect(deck.cards.map(({ id, cover }) => [id, cover])).toEqual([
        ['member', 'premium-koruna'],
        ['lapsed', null],
      ]);
    });

    it('has no cards while the feature is off', async () => {
      const { service, repository } = setup(
        meRow({ partnerSearchEnabledAt: null }),
      );
      const deck = await service.getDeck(me, {}, now);
      expect(deck.cards).toEqual([]);
      expect(deck.settings.isEnabled).toBe(false);
      expect(repository.findCandidates).not.toHaveBeenCalled();
    });

    it('has no cards without a home, and says so', async () => {
      const { service } = setup(meRow({ home: null }));
      const deck = await service.getDeck(me, {}, now);
      expect(deck.cards).toEqual([]);
      expect(deck.settings.hasHome).toBe(false);
    });

    it('stops at the daily limit without premium, showing nobody', async () => {
      const { service, repository } = setup();
      repository.countLikesSince.mockResolvedValue(PARTNER_FREE_LIKES_PER_DAY);
      const deck = await service.getDeck(me, {}, now);
      expect(deck.cards).toEqual([]);
      expect(deck.allowance.likesLeft).toBe(0);
      expect(repository.findCandidates).not.toHaveBeenCalled();
    });

    it('has no limit with premium', async () => {
      const { service, premium, repository } = setup();
      premium.isPremium.mockResolvedValue(true);
      repository.countLikesSince.mockResolvedValue(100);
      const deck = await service.getDeck(me, {}, now);
      expect(deck.allowance.likesLeft).toBeNull();
      expect(deck.cards).toEqual([{ ...card, isPremium: false }]);
    });

    it('filters by gender only for someone who shows their own', async () => {
      const { service } = setup();
      await expect(
        service.getDeck(me, { gender: 'FEMALE' }, now),
      ).rejects.toThrow(BadRequestException);
    });

    it('passes the gender filter to the query', async () => {
      const { service, repository } = setup(
        meRow({ partnerShowsGender: true }),
      );
      await service.getDeck(me, { gender: 'FEMALE' }, now);
      expect(repository.findCandidates).toHaveBeenCalledWith(
        expect.objectContaining({ gender: 'FEMALE' }),
      );
    });
  });

  describe('swipe', () => {
    it('likes someone in the deck silently', async () => {
      const { service, repository, notifications } = setup();
      const swipe = await service.swipe(me, 'tomas', 'LIKE', now);
      expect(swipe.result).toBe('LIKED');
      expect(repository.swipe).toHaveBeenCalledWith({
        swiperId: 'me',
        targetId: 'tomas',
        direction: 'LIKE',
        likeLimit: PARTNER_FREE_LIKES_PER_DAY,
        dayStart: new Date('2030-01-09T23:00:00Z'),
        now,
        isStillInDeck: expect.any(Function),
      });
      expect(notifications.notifyPartnerMatch).not.toHaveBeenCalled();
    });

    it('tells both when the like makes them friends', async () => {
      const { service, repository, notifications } = setup();
      repository.swipe.mockResolvedValue({ kind: 'MATCHED', isNew: true });
      expect((await service.swipe(me, 'tomas', 'LIKE', now)).result).toBe(
        'MATCHED',
      );
      expect(notifications.notifyPartnerMatch).toHaveBeenCalledWith({
        pair: [{ id: 'me' }, { id: 'tomas' }],
      });
    });

    it('does not tell twice when the other like made the friendship', async () => {
      const { service, repository, notifications } = setup();
      repository.swipe.mockResolvedValue({ kind: 'MATCHED', isNew: false });
      await service.swipe(me, 'tomas', 'LIKE', now);
      expect(notifications.notifyPartnerMatch).not.toHaveBeenCalled();
    });

    it('refuses a like over the daily limit before looking any further', async () => {
      const { service, repository } = setup();
      repository.countLikesSince.mockResolvedValue(PARTNER_FREE_LIKES_PER_DAY);
      await expect(service.swipe(me, 'tomas', 'LIKE', now)).rejects.toThrow(
        BadRequestException,
      );
      expect(repository.swipe).not.toHaveBeenCalled();
    });

    it('still lets a person pass at the daily limit', async () => {
      const { service, repository } = setup();
      repository.countLikesSince.mockResolvedValue(PARTNER_FREE_LIKES_PER_DAY);
      repository.swipe.mockResolvedValue({ kind: 'PASSED' });
      expect((await service.swipe(me, 'tomas', 'PASS', now)).result).toBe(
        'PASSED',
      );
    });

    it('refuses the last like taken by another request meanwhile', async () => {
      const { service, repository } = setup();
      repository.swipe.mockResolvedValue({ kind: 'LIMIT_REACHED' });
      await expect(service.swipe(me, 'tomas', 'LIKE', now)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('gives premium no limit', async () => {
      const { service, premium, repository } = setup();
      premium.isPremium.mockResolvedValue(true);
      repository.countLikesSince.mockResolvedValue(500);
      await service.swipe(me, 'tomas', 'LIKE', now);
      expect(repository.swipe).toHaveBeenCalledWith(
        expect.objectContaining({ likeLimit: null }),
      );
    });

    // The deck is checked inside the swipe's transaction,
    // with the blocks read then, so one that lands meanwhile stops the match.
    it('checks the person is in the deck inside the transaction, blocks included', async () => {
      const { service, repository } = setup();
      const tx = { inTransaction: true };
      let isInDeck: boolean | undefined;
      repository.swipe.mockImplementation(async (data) => {
        isInDeck = await data.isStillInDeck(tx as never);
        return { kind: 'LIKED' };
      });
      await service.swipe(me, 'tomas', 'LIKE', now);
      expect(isInDeck).toBe(true);
      expect(repository.findCandidates).toHaveBeenCalledWith(
        expect.objectContaining({
          onlyUserId: 'tomas',
          limit: 1,
          excludedUserIds: ['blocked-by-me', 'blocked-me'],
        }),
        tx,
      );
    });

    it('does not know anyone outside the deck', async () => {
      const { service, repository } = setup();
      repository.findCandidates.mockResolvedValue([]);
      repository.swipe.mockImplementation(async (data) =>
        (await data.isStillInDeck({} as never))
          ? { kind: 'LIKED' }
          : { kind: 'GONE' },
      );
      await expect(service.swipe(me, 'stranger', 'LIKE', now)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('refuses swiping while the feature is off', async () => {
      const { service } = setup(meRow({ partnerSearchEnabledAt: null }));
      await expect(service.swipe(me, 'tomas', 'PASS', now)).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
