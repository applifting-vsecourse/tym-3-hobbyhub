import { PersonEventPage } from '@/modules/event/domain/event';
import { FriendEventsService } from '@/modules/event/services/friend-events.service';
import { FriendshipService } from '@/modules/friendship/services/friendship.service';
import { Onboarding } from '@/modules/onboarding/domain/onboarding';
import { OnboardingService } from '@/modules/onboarding/services/onboarding.service';
import { PROFILE_IMAGE_PREFIX } from '@/modules/profile/domain/profile';
import {
  ProfileRepository,
  ProfileRow,
} from '@/modules/profile/repositories/profile.repository';
import {
  NO_USER_RATING_SCORES,
  UserRatingScores,
} from '@/modules/rating/domain/rating';
import { RatingsService } from '@/modules/rating/services/ratings.service';
import { Identity } from '@/shared/auth/domain/identity';
import { sharp } from '@/shared/image/sharp';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { ProfileService } from './profile.service';

// Nobody is blocked here; blocks have tests of their own.
const noBlocks = (): MockProxy<UserBlockVisibility> => {
  const blocks = mock<UserBlockVisibility>();
  blocks.hiddenFor.mockResolvedValue([]);
  blocks.hiddenFrom.mockResolvedValue([]);
  blocks.blockedBy.mockResolvedValue([]);
  return blocks;
};

const user = new Identity('u1', 'jana@example.com', 'Jana', true);

const aRow = (overrides: Partial<ProfileRow> = {}): ProfileRow => ({
  name: 'Jana',
  nicknameChangedAt: null,
  createdAt: new Date('2026-09-01T10:00:00Z'),
  bio: null,
  image: null,
  profileCover: null,
  gender: 'FEMALE',
  birthYear: 1990,
  friendsSeeEventHistory: true,
  friendsSeeUpcomingEvents: false,
  ...overrides,
});

const anOnboarding = (overrides: Partial<Onboarding> = {}): Onboarding => ({
  stepsDone: 0,
  skipped: false,
  completedAt: null,
  interests: [],
  address: null,
  travelRadiusKm: null,
  bio: null,
  image: null,
  ...overrides,
});

describe('ProfileService', () => {
  const setup = (
    row: ProfileRow | null = aRow(),
    onboarding: Onboarding = anOnboarding(),
    scores: UserRatingScores = NO_USER_RATING_SCORES,
  ): {
    repository: MockProxy<ProfileRepository>;
    onboardingService: MockProxy<OnboardingService>;
    friendshipService: MockProxy<FriendshipService>;
    blocks: MockProxy<UserBlockVisibility>;
    friendEvents: MockProxy<FriendEventsService>;
    premium: MockProxy<PremiumStatus>;
    service: ProfileService;
  } => {
    const repository = mock<ProfileRepository>();
    repository.getRow.mockResolvedValue(row);
    repository.updatePublic.mockResolvedValue(row ?? aRow());
    const onboardingService = mock<OnboardingService>();
    onboardingService.getOnboarding.mockResolvedValue(onboarding);
    onboardingService.getOnboardingOf.mockResolvedValue(onboarding);
    const friendshipService = mock<FriendshipService>();
    friendshipService.relationBetween.mockResolvedValue('none');
    const ratingsService = mock<RatingsService>();
    ratingsService.getUserScores.mockResolvedValue(scores);
    const blocks = noBlocks();
    friendshipService.friendVisibilityFor.mockResolvedValue(null);
    const friendEvents = mock<FriendEventsService>();
    const premium = mock<PremiumStatus>();
    premium.isPremium.mockResolvedValue(false);
    return {
      repository,
      onboardingService,
      friendshipService,
      blocks,
      friendEvents,
      premium,
      service: new ProfileService(
        repository,
        onboardingService,
        friendshipService,
        blocks,
        ratingsService,
        friendEvents,
        premium,
      ),
    };
  };

  describe('the gold cover', () => {
    const withGold = aRow({ profileCover: 'premium-koruna' });

    it('is on the profile while its owner has premium', async () => {
      const { premium, service } = setup(withGold);
      premium.isPremium.mockResolvedValue(true);
      await expect(service.getProfile(user)).resolves.toMatchObject({
        cover: 'premium-koruna',
        waitingCover: null,
      });
    });

    it('waits for the renewal once premium ends, and only its owner knows', async () => {
      const { repository, service } = setup(withGold);
      repository.getPublicRow.mockResolvedValue({ ...withGold, id: 'u2' });
      await expect(service.getProfile(user)).resolves.toMatchObject({
        cover: null,
        waitingCover: 'premium-koruna',
      });
      const shown = await service.getPublicProfile('u2', user);
      expect(shown.cover).toBeNull();
      expect(shown).not.toHaveProperty('waitingCover');
    });

    it('keeps an ordinary cover without premium', async () => {
      const { service } = setup(aRow({ profileCover: 'florbal' }));
      await expect(service.getProfile(user)).resolves.toMatchObject({
        cover: 'florbal',
        waitingCover: null,
      });
    });
  });

  // ADR-0027: the scores, as an organizer and as a participant.
  describe('ratings', () => {
    const twoAndThree: UserRatingScores = {
      asOrganizer: { count: 3, average: 4 },
      asParticipant: { count: 2, average: 5 },
    };

    it('gives the owner both scores whole, even below three ratings', async () => {
      const { service } = setup(aRow(), anOnboarding(), twoAndThree);
      await expect(service.getProfile(user)).resolves.toMatchObject({
        ratings: {
          asOrganizer: { count: 3, average: 4 },
          asParticipant: { count: 2, average: 5 },
        },
      });
    });

    it('hides both numbers from others below three ratings', async () => {
      const { repository, service } = setup(
        aRow(),
        anOnboarding(),
        twoAndThree,
      );
      repository.getPublicRow.mockResolvedValue({
        id: 'u2',
        name: 'Petr',
        bio: null,
        image: null,
        profileCover: null,
      });
      await expect(service.getPublicProfile('u2', user)).resolves.toMatchObject(
        {
          ratings: {
            asOrganizer: { count: 3, average: 4 },
            asParticipant: { count: null, average: null },
          },
        },
      );
    });
  });

  it('puts the account and the onboarding answers together', async () => {
    const { service } = setup(aRow({ bio: 'Hraju rok' }));
    await expect(service.getProfile(user)).resolves.toMatchObject({
      name: 'Jana',
      bio: 'Hraju rok',
      gender: 'FEMALE',
      birthYear: 1990,
      interests: [],
      address: null,
    });
  });

  it('is not found for an unknown user', async () => {
    const { service } = setup(null);
    await expect(service.getProfile(user)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  describe('updatePublic', () => {
    const refusal = async (promise: Promise<unknown>): Promise<unknown> => {
      const error = await promise.then(
        () => null,
        (thrown: unknown) => thrown,
      );
      expect(error).toBeInstanceOf(BadRequestException);
      return (error as BadRequestException).getResponse();
    };

    // A real picture, because the server decodes it and writes it again.
    const aWebp = async (side: number): Promise<string> =>
      PROFILE_IMAGE_PREFIX +
      (
        await sharp({
          create: {
            width: side,
            height: side,
            channels: 3,
            background: { r: 10, g: 120, b: 200 },
          },
        })
          .webp()
          .toBuffer()
      ).toString('base64');

    it('saves a WebP photo shrunk to 512 px', async () => {
      const { service, repository } = setup();
      await service.updatePublic(user, { image: await aWebp(1000) });
      const saved = (
        repository.updatePublic.mock.calls[0][1] as {
          image: string;
        }
      ).image;
      const meta = await sharp(
        Buffer.from(saved.slice(PROFILE_IMAGE_PREFIX.length), 'base64'),
      ).metadata();
      expect([meta.width, meta.height]).toEqual([512, 512]);
    });

    it('refuses nonsense behind the WebP prefix and saves nothing', async () => {
      const { service, repository } = setup();
      await expect(
        service.updatePublic(user, {
          image: PROFILE_IMAGE_PREFIX + 'AAAA',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updatePublic).not.toHaveBeenCalled();
    });

    it('refuses a photo that is not WebP and saves nothing', async () => {
      const { service, repository } = setup();
      await expect(
        service.updatePublic(user, { image: 'data:image/png;base64,AAAA' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updatePublic).not.toHaveBeenCalled();
    });

    it('saves the cover as profileCover', async () => {
      const { service, repository } = setup();
      await service.updatePublic(user, { cover: 'florbal' });
      expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
        profileCover: 'florbal',
      });
    });

    it('refuses a malformed cover and saves nothing', async () => {
      const { service, repository } = setup();
      await expect(
        service.updatePublic(user, { cover: 'Not A Cover' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updatePublic).not.toHaveBeenCalled();
    });

    it('saves a gold cover for someone with premium', async () => {
      const { repository, premium, service } = setup();
      premium.isPremium.mockResolvedValue(true);
      await service.updatePublic(user, { cover: 'premium-koruna' });
      expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
        profileCover: 'premium-koruna',
      });
    });

    it('refuses a gold cover without premium and saves nothing', async () => {
      const { repository, service } = setup();
      await expect(
        refusal(
          service.updatePublic(user, { bio: 'Ahoj', cover: 'premium-koruna' }),
        ),
      ).resolves.toMatchObject({ violations: ['PREMIUM_REQUIRED'] });
      expect(repository.updatePublic).not.toHaveBeenCalled();
    });

    it('leaves the waiting gold cover alone when the rest of the profile is saved', async () => {
      const { repository, service } = setup(
        aRow({ profileCover: 'premium-koruna' }),
      );
      await service.updatePublic(user, { bio: 'Ahoj' });
      expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
        bio: 'Ahoj',
      });
    });

    it('resets the cover to the default with null', async () => {
      const { service, repository } = setup();
      await service.updatePublic(user, { cover: null });
      expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
        profileCover: null,
      });
    });

    it('removes the photo with null', async () => {
      const { service, repository } = setup();
      await service.updatePublic(user, { image: null });
      expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
        image: null,
      });
    });

    // ADR-0025.
    describe('the nickname', () => {
      const now = new Date('2026-11-15T12:00:00Z');
      const daysAgo = (days: number): Date =>
        new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

      it('saves a free nickname with the moment of the change', async () => {
        const { service, repository } = setup();
        repository.isNicknameTaken.mockResolvedValue(false);
        await service.updatePublic(user, { name: 'KacenkaJana' }, now);
        expect(repository.isNicknameTaken).toHaveBeenCalledWith(
          'KacenkaJana',
          'u1',
        );
        expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
          nickname: {
            nickname: 'KacenkaJana',
            changedAt: now,
            previousChangeAtMost: daysAgo(30),
          },
        });
      });

      it('answers with the saved row and does not read the profile again', async () => {
        const { service, repository } = setup();
        repository.isNicknameTaken.mockResolvedValue(false);
        repository.updatePublic.mockResolvedValue(
          aRow({ name: 'KacenkaJana', nicknameChangedAt: now }),
        );
        await expect(
          service.updatePublic(user, { name: 'KacenkaJana' }, now),
        ).resolves.toMatchObject({ name: 'KacenkaJana' });
        expect(repository.getRow).toHaveBeenCalledTimes(1);
      });

      it('takes the same nickname as no change, even within 30 days', async () => {
        const { service, repository } = setup(
          aRow({ nicknameChangedAt: daysAgo(1) }),
        );
        await service.updatePublic(user, { name: 'Jana', bio: 'Ahoj' }, now);
        expect(repository.isNicknameTaken).not.toHaveBeenCalled();
        expect(repository.updatePublic).toHaveBeenCalledWith('u1', {
          bio: 'Ahoj',
        });
      });

      it('refuses a nickname someone else has and saves nothing', async () => {
        const { service, repository } = setup();
        repository.isNicknameTaken.mockResolvedValue(true);
        await expect(
          refusal(service.updatePublic(user, { name: 'BreadCritic' }, now)),
        ).resolves.toMatchObject({ violations: ['NICKNAME_TAKEN'] });
        expect(repository.updatePublic).not.toHaveBeenCalled();
      });

      it('refuses it when someone took it between the check and the save', async () => {
        const { service, repository } = setup();
        repository.isNicknameTaken.mockResolvedValue(false);
        repository.updatePublic.mockResolvedValue('NICKNAME_TAKEN');
        await expect(
          refusal(service.updatePublic(user, { name: 'BreadCritic' }, now)),
        ).resolves.toMatchObject({ violations: ['NICKNAME_TAKEN'] });
      });

      it('refuses it when another request changed it between the check and the save', async () => {
        const { service, repository } = setup();
        repository.isNicknameTaken.mockResolvedValue(false);
        repository.updatePublic.mockResolvedValue('NICKNAME_CHANGE_TOO_SOON');
        await expect(
          refusal(service.updatePublic(user, { name: 'KacenkaJana' }, now)),
        ).resolves.toMatchObject({ violations: ['NICKNAME_CHANGE_TOO_SOON'] });
      });

      it.each([
        ['a reserved word', 'JanaAdmin', 'NICKNAME_RESERVED'],
        ['a space', 'Jana Nova', 'NICKNAME_INVALID'],
      ])('refuses a nickname with %s', async (_, name, code) => {
        const { service, repository } = setup();
        await expect(
          refusal(service.updatePublic(user, { name }, now)),
        ).resolves.toMatchObject({ violations: [code] });
        expect(repository.updatePublic).not.toHaveBeenCalled();
      });

      it('refuses a change within 30 days of the last one', async () => {
        const { service, repository } = setup(
          aRow({ nicknameChangedAt: daysAgo(29) }),
        );
        repository.isNicknameTaken.mockResolvedValue(false);
        await expect(
          refusal(service.updatePublic(user, { name: 'KacenkaJana' }, now)),
        ).resolves.toMatchObject({ violations: ['NICKNAME_CHANGE_TOO_SOON'] });
        expect(repository.updatePublic).not.toHaveBeenCalled();
      });

      it('lets the nickname change again after 30 days', async () => {
        const { service, repository } = setup(
          aRow({ nicknameChangedAt: daysAgo(30) }),
        );
        repository.isNicknameTaken.mockResolvedValue(false);
        await service.updatePublic(user, { name: 'KacenkaJana' }, now);
        expect(repository.updatePublic).toHaveBeenCalled();
      });

      it('tells the owner when the nickname may change again', async () => {
        const { service } = setup(aRow({ nicknameChangedAt: daysAgo(10) }));
        await expect(service.getProfile(user, now)).resolves.toMatchObject({
          nicknameChangeableFrom: new Date(
            daysAgo(10).getTime() + 30 * 24 * 60 * 60 * 1000,
          ),
        });
      });
    });
  });

  it('reports what friends may see of the events', async () => {
    const { service } = setup(
      aRow({ friendsSeeEventHistory: false, friendsSeeUpcomingEvents: true }),
    );
    await expect(service.getProfile(user)).resolves.toMatchObject({
      friendVisibility: {
        friendsSeeEventHistory: false,
        friendsSeeUpcomingEvents: true,
      },
    });
  });

  describe('updatePrivate', () => {
    const now = new Date('2026-11-03T10:00:00Z');

    it('corrects the gender beside the same year of birth', async () => {
      const { service, repository } = setup();
      await service.updatePrivate(
        user,
        { details: { gender: 'MALE', birthYear: 1990 } },
        now,
      );
      expect(repository.updatePrivate).toHaveBeenCalledWith('u1', {
        gender: 'MALE',
        birthYear: 1990,
      });
    });

    it('fills in a year of birth the account does not have', async () => {
      const { service, repository } = setup(aRow({ birthYear: null }));
      await service.updatePrivate(
        user,
        { details: { gender: 'MALE', birthYear: 1985 } },
        now,
      );
      expect(repository.updatePrivate).toHaveBeenCalledWith('u1', {
        gender: 'MALE',
        birthYear: 1985,
      });
    });

    it('refuses another year of birth, switches and all', async () => {
      const { service, repository } = setup();
      await expect(
        service.updatePrivate(
          user,
          {
            details: { gender: 'MALE', birthYear: 1985 },
            friendVisibility: {
              friendsSeeEventHistory: false,
              friendsSeeUpcomingEvents: false,
            },
          },
          now,
        ),
      ).rejects.toMatchObject({
        status: 409,
        response: { code: 'BIRTH_YEAR_LOCKED' },
      });
      expect(repository.updatePrivate).not.toHaveBeenCalled();
    });

    // The switches alone, for an account without the details too.
    it('saves both switches and returns the profile', async () => {
      const { service, repository } = setup();
      await service.updatePrivate(user, {
        friendVisibility: {
          friendsSeeEventHistory: false,
          friendsSeeUpcomingEvents: true,
        },
      });
      expect(repository.updatePrivate).toHaveBeenCalledWith('u1', {
        friendsSeeEventHistory: false,
        friendsSeeUpcomingEvents: true,
      });
      expect(repository.getRow).toHaveBeenCalledWith('u1');
    });

    // One write, so the form never saves only half of what it sent.
    it('saves the details and the switches in one write', async () => {
      const { service, repository } = setup();
      await service.updatePrivate(
        user,
        {
          details: { gender: 'FEMALE', birthYear: 1990 },
          friendVisibility: {
            friendsSeeEventHistory: true,
            friendsSeeUpcomingEvents: true,
          },
        },
        now,
      );
      expect(repository.updatePrivate).toHaveBeenCalledTimes(1);
      expect(repository.updatePrivate).toHaveBeenCalledWith('u1', {
        gender: 'FEMALE',
        birthYear: 1990,
        friendsSeeEventHistory: true,
        friendsSeeUpcomingEvents: true,
      });
    });

    it('refuses someone under 18, switches and all', async () => {
      const { service, repository } = setup(aRow({ birthYear: null }));
      await expect(
        service.updatePrivate(
          user,
          {
            details: { gender: 'MALE', birthYear: 2009 },
            friendVisibility: {
              friendsSeeEventHistory: false,
              friendsSeeUpcomingEvents: false,
            },
          },
          now,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updatePrivate).not.toHaveBeenCalled();
    });

    it('writes nothing for an empty request', async () => {
      const { service, repository } = setup();
      await service.updatePrivate(user, {});
      expect(repository.updatePrivate).not.toHaveBeenCalled();
      expect(repository.getRow).toHaveBeenCalledWith('u1');
    });
  });

  describe('updateLocation', () => {
    const address = {
      street: 'Sokolovská 12',
      district: null,
      city: 'Praha 8',
      postalCode: '186 00',
      country: 'Česko',
      latitude: 50.0942,
      longitude: 14.4421,
    };

    it('keeps the travel radius the user has', async () => {
      const { service, onboardingService } = setup(
        aRow(),
        anOnboarding({ travelRadiusKm: 40 }),
      );
      await service.updateLocation(user, address);
      expect(onboardingService.replaceLocation).toHaveBeenCalledWith(user, {
        address,
        travelRadiusKm: 40,
      });
    });

    it('saves a new travel radius with the address', async () => {
      const { service, onboardingService } = setup(
        aRow(),
        anOnboarding({ travelRadiusKm: 40 }),
      );
      await service.updateLocation(user, { ...address, travelRadiusKm: 15 });
      expect(onboardingService.replaceLocation).toHaveBeenCalledWith(user, {
        address,
        travelRadiusKm: 15,
      });
    });

    it('takes the default radius for a first address', async () => {
      const { service, onboardingService } = setup();
      await service.updateLocation(user, address);
      expect(onboardingService.replaceLocation).toHaveBeenCalledWith(user, {
        address,
        travelRadiusKm: 25,
      });
    });
  });

  describe('updateLanguage', () => {
    it("saves the language to the signed-in user's account", async () => {
      const { service, repository } = setup();
      await service.updateLanguage(user, 'EN');
      expect(repository.updateLanguage).toHaveBeenCalledWith('u1', 'EN');
    });
  });

  describe('removeLocation', () => {
    it('clears the whole location and answers with the profile without it', async () => {
      const { service, repository, onboardingService } = setup(
        aRow(),
        anOnboarding(),
      );
      const profile = await service.removeLocation(user);
      expect(repository.clearLocation).toHaveBeenCalledWith('u1');
      expect(onboardingService.replaceLocation).not.toHaveBeenCalled();
      expect(profile.address).toBeNull();
      expect(profile.travelRadiusKm).toBeNull();
    });

    it('clears before it reads, so the answer is what is stored', async () => {
      const { service, repository } = setup();
      const order: string[] = [];
      repository.clearLocation.mockImplementation(() => {
        order.push('clear');
        return Promise.resolve();
      });
      repository.getRow.mockImplementation(() => {
        order.push('read');
        return Promise.resolve(aRow());
      });
      await service.removeLocation(user);
      expect(order).toEqual(['clear', 'read']);
    });
  });

  describe('getPublicProfile', () => {
    const publicRow = {
      id: 'u2',
      name: 'Petr',
      createdAt: new Date('2026-09-02T10:00:00Z'),
      bio: 'Běhám',
      image: null,
      profileCover: null,
    };

    it('carries neither e-mail, gender, birth year nor address', async () => {
      const { service, repository, onboardingService } = setup();
      repository.getPublicRow.mockResolvedValue(publicRow);
      onboardingService.getInterestsOf.mockResolvedValue([]);
      const profile = await service.getPublicProfile('u2', user);
      expect(Object.keys(profile).sort()).toEqual([
        'bio',
        'cover',
        'id',
        'image',
        'interests',
        'isBlockedByMe',
        'isPremium',
        'name',
        'ratings',
        'relation',
      ]);
    });

    // ADR-0041: the premium badge on the profile.
    it('says whether the person has premium', async () => {
      const { service, repository, onboardingService, premium } = setup();
      repository.getPublicRow.mockResolvedValue(publicRow);
      onboardingService.getInterestsOf.mockResolvedValue([]);
      premium.isPremium.mockResolvedValue(true);
      await expect(service.getPublicProfile('u2', user)).resolves.toMatchObject(
        { isPremium: true },
      );
      expect(premium.isPremium).toHaveBeenCalledWith('u2');
    });

    // The profile says where the signed-in viewer stands with the person.
    it.each(['none', 'request_sent', 'request_received', 'friends'] as const)(
      "carries the viewer's relation (%s)",
      async (relation) => {
        const { service, repository, onboardingService, friendshipService } =
          setup();
        repository.getPublicRow.mockResolvedValue(publicRow);
        onboardingService.getInterestsOf.mockResolvedValue([]);
        friendshipService.relationBetween.mockResolvedValue(relation);
        await expect(
          service.getPublicProfile('u2', user),
        ).resolves.toMatchObject({ relation });
        expect(friendshipService.relationBetween).toHaveBeenCalledWith(
          'u1',
          'u2',
        );
      },
    );
    // The viewer sees their own block, to offer undoing it.
    it('says whether the viewer blocked the person', async () => {
      const { service, repository, onboardingService, blocks } = setup();
      blocks.blockedBy.mockResolvedValue(['u2']);
      repository.getPublicRow.mockResolvedValue(publicRow);
      onboardingService.getInterestsOf.mockResolvedValue([]);

      await expect(service.getPublicProfile('u2', user)).resolves.toMatchObject(
        { isBlockedByMe: true },
      );
      expect(blocks.blockedBy).toHaveBeenCalledWith('u1');
    });

    it('answers not found for a user that does not exist', async () => {
      const { service, repository } = setup();
      repository.getPublicRow.mockResolvedValue(null);
      await expect(service.getPublicProfile('nobody', user)).rejects.toThrow(
        NotFoundException,
      );
    });

    // A friend's events, each part by its switch; absent otherwise.
    describe('friend events', () => {
      const page: PersonEventPage = { items: [], total: 0, nextOffset: null };

      it.each([
        [true, true, ['pastEvents', 'upcomingEvents']],
        [true, false, ['upcomingEvents']],
        [false, true, ['pastEvents']],
        [false, false, []],
      ])(
        'upcoming %s, history %s: carries %j',
        async (upcoming, history, fields) => {
          const {
            service,
            repository,
            onboardingService,
            friendshipService,
            friendEvents,
          } = setup();
          repository.getPublicRow.mockResolvedValue(publicRow);
          onboardingService.getInterestsOf.mockResolvedValue([]);
          friendshipService.relationBetween.mockResolvedValue('friends');
          friendshipService.friendVisibilityFor.mockResolvedValue({
            friendsSeeUpcomingEvents: upcoming,
            friendsSeeEventHistory: history,
          });
          friendEvents.getPersonEvents.mockResolvedValue(page);

          const profile = await service.getPublicProfile('u2', user);

          expect(
            Object.keys(profile)
              .filter((key) => key.endsWith('Events'))
              .sort(),
          ).toEqual(fields);
          expect(friendEvents.getPersonEvents).toHaveBeenCalledTimes(
            fields.length,
          );
        },
      );

      it('carries no events for someone who is not a friend', async () => {
        const { service, repository, onboardingService, friendEvents } =
          setup();
        repository.getPublicRow.mockResolvedValue(publicRow);
        onboardingService.getInterestsOf.mockResolvedValue([]);

        const profile = await service.getPublicProfile('u2', user);

        expect(profile).not.toHaveProperty('upcomingEvents');
        expect(profile).not.toHaveProperty('pastEvents');
        expect(friendEvents.getPersonEvents).not.toHaveBeenCalled();
      });

      it('gives a further page when the switch allows it', async () => {
        const { service, friendshipService, friendEvents } = setup();
        friendshipService.friendVisibilityFor.mockResolvedValue({
          friendsSeeUpcomingEvents: false,
          friendsSeeEventHistory: true,
        });
        friendEvents.getPersonEvents.mockResolvedValue(page);

        await expect(
          service.getFriendEvents('u2', user, 'past', 10),
        ).resolves.toBe(page);
        expect(friendEvents.getPersonEvents).toHaveBeenCalledWith(
          'u2',
          user,
          'past',
          10,
        );
      });

      it.each([
        ['not a friend', null],
        [
          'the switch off',
          { friendsSeeUpcomingEvents: false, friendsSeeEventHistory: true },
        ],
      ])('answers not found with %s', async (_, visibility) => {
        const { service, friendshipService, friendEvents } = setup();
        friendshipService.friendVisibilityFor.mockResolvedValue(visibility);

        await expect(
          service.getFriendEvents('u2', user, 'upcoming', 0),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(friendEvents.getPersonEvents).not.toHaveBeenCalled();
      });
    });
  });

  // The account and the private profile fields, for the administration.
  describe('getUserForAdministration', () => {
    const account = {
      id: 'u2',
      name: 'Petr',
      email: 'petr@example.com',
      emailVerified: false,
      status: 'ACTIVE' as const,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };

    it('puts the account and the whole profile together', async () => {
      const { repository, onboardingService, service } = setup();
      repository.getAccount.mockResolvedValue(account);

      const detail = await service.getUserForAdministration('u2');

      expect(detail.account).toBe(account);
      expect(detail.profile).toMatchObject({
        gender: 'FEMALE',
        birthYear: 1990,
      });
      expect(repository.getRow).toHaveBeenCalledWith('u2');
      expect(onboardingService.getOnboardingOf).toHaveBeenCalledWith('u2');
    });

    it('is not found for an unknown user', async () => {
      const { repository, service } = setup();
      repository.getAccount.mockResolvedValue(null);

      await expect(
        service.getUserForAdministration('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
