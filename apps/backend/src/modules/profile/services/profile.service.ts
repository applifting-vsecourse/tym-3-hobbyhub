import { EventPeriod, PersonEventPage } from '@/modules/event/domain/event';
import { FriendEventsService } from '@/modules/event/services/friend-events.service';
import {
  FriendVisibility,
  friendVisibilitySwitchOf,
} from '@/modules/friendship/domain/friendship';
import { FriendshipService } from '@/modules/friendship/services/friendship.service';
import {
  HomeAddress,
  InterestInput,
  TRAVEL_RADIUS_DEFAULT_KM,
} from '@/modules/onboarding/domain/onboarding';
import { OnboardingService } from '@/modules/onboarding/services/onboarding.service';
import {
  AdminUserDetail,
  AdminUserListItem,
  coverViolations,
  imageViolations,
  isBirthYearLocked,
  privateDetailsViolations,
  Profile,
  PublicProfile,
} from '@/modules/profile/domain/profile';
import {
  NicknameChange,
  ProfileRepository,
  ProfileRow,
} from '@/modules/profile/repositories/profile.repository';
import { shownUserRatingScores } from '@/modules/rating/domain/rating';
import { RatingsService } from '@/modules/rating/services/ratings.service';
import {
  AdminListQuery,
  AdminPage,
} from '@/shared/admin-auth/domain/administration';
import { Identity } from '@/shared/auth/domain/identity';
import {
  nicknameChangeableFrom,
  nicknamePreviousChangeAtMost,
  nicknameViolation,
} from '@/shared/auth/registration/nickname';
import { Gender, Language } from '@/shared/auth/registration/registration';
import { apiError } from '@/shared/http/api-error';
import {
  COVER_MAX_SIDE_PX,
  normalizedOrThrow,
  PHOTO_MAX_SIDE_PX,
} from '@/shared/image/normalize-image';
import { isPremiumCover, shownCover } from '@/shared/premium/premium-cover';
import { premiumRequiredException } from '@/shared/premium/premium-required.exception';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class ProfileService {
  constructor(
    private readonly profileRepository: ProfileRepository,
    private readonly onboardingService: OnboardingService,
    private readonly friendshipService: FriendshipService,
    private readonly blocks: UserBlockVisibility,
    private readonly ratingsService: RatingsService,
    private readonly friendEvents: FriendEventsService,
    private readonly premium: PremiumStatus,
  ) {}

  async getProfile(user: Identity, now = new Date()): Promise<Profile> {
    return this.getProfileOf(user.id, now);
  }

  private async getProfileOf(
    userId: string,
    now = new Date(),
  ): Promise<Profile> {
    const row = await this.profileRepository.getRow(userId);
    if (!row) throw new NotFoundException('User not found');
    return this.profileFrom(row, userId, now);
  }

  private async profileFrom(
    row: ProfileRow,
    userId: string,
    now: Date,
  ): Promise<Profile> {
    const [onboarding, ratings, isPremium] = await Promise.all([
      this.onboardingService.getOnboardingOf(userId),
      this.ratingsService.getUserScores(userId),
      this.premium.isPremium(userId, now),
    ]);
    const cover = shownCover(row.profileCover, isPremium);
    return {
      name: row.name,
      nicknameChangeableFrom: nicknameChangeableFrom(
        row.nicknameChangedAt,
        now,
      ),
      joinedAt: row.createdAt,
      bio: row.bio,
      image: row.image,
      cover,
      waitingCover: cover === row.profileCover ? null : row.profileCover,
      gender: row.gender,
      birthYear: row.birthYear,
      interests: onboarding.interests,
      address: onboarding.address,
      travelRadiusKm: onboarding.travelRadiusKm,
      friendVisibility: {
        friendsSeeEventHistory: row.friendsSeeEventHistory,
        friendsSeeUpcomingEvents: row.friendsSeeUpcomingEvents,
      },
      ratings: shownUserRatingScores(ratings, true),
    };
  }

  // Another person's profile: only what the visibility matrix lets any
  // signed-in person see. The e-mail is never part of it.
  // The profile of someone blocked from the viewer does not exist.
  // With the viewer's relation to the person (friends, a request either way).
  async getPublicProfile(
    userId: string,
    viewer: Identity,
  ): Promise<PublicProfile> {
    const [hidden, blocked] = await Promise.all([
      this.blocks.hiddenFor(viewer.id),
      this.blocks.blockedBy(viewer.id),
    ]);
    const row = hidden.includes(userId)
      ? null
      : await this.profileRepository.getPublicRow(userId);
    if (!row) throw new NotFoundException('User not found');
    const [interests, relation, ratings, shown, isPremium] = await Promise.all([
      this.onboardingService.getInterestsOf(userId),
      this.friendshipService.relationBetween(viewer.id, userId),
      this.ratingsService.getUserScores(userId),
      this.friendshipService.friendVisibilityFor(viewer.id, userId),
      this.premium.isPremium(userId),
    ]);
    // A friend's events, each part only when its switch allows it;
    // otherwise the field is not in the answer at all.
    const [upcomingEvents, pastEvents] = await Promise.all(
      (['upcoming', 'past'] as const).map((period) =>
        shown?.[friendVisibilitySwitchOf(period)]
          ? this.friendEvents.getPersonEvents(userId, viewer, period, 0)
          : undefined,
      ),
    );
    return {
      id: row.id,
      name: row.name,
      bio: row.bio,
      image: row.image,
      cover: shownCover(row.profileCover, isPremium),
      interests,
      relation,
      // Someone opening their own public profile sees it as others do.
      ratings: shownUserRatingScores(ratings, false),
      isBlockedByMe: blocked.includes(userId),
      isPremium,
      ...(upcomingEvents && { upcomingEvents }),
      ...(pastEvents && { pastEvents }),
    };
  }

  /**
   * A further page of a friend's upcoming or past events on their
   * profile. To anyone the profile does not show them to (not a friend, the
   * switch off, blocked) they do not exist: 404, like a missing profile.
   */
  async getFriendEvents(
    userId: string,
    viewer: Identity,
    period: EventPeriod,
    offset: number,
  ): Promise<PersonEventPage> {
    const hidden = await this.blocks.hiddenFor(viewer.id);
    const shown = hidden.includes(userId)
      ? null
      : await this.friendshipService.friendVisibilityFor(viewer.id, userId);
    if (!shown?.[friendVisibilitySwitchOf(period)]) {
      throw new NotFoundException('Events not found');
    }
    return this.friendEvents.getPersonEvents(userId, viewer, period, offset);
  }

  // Only what is sent is changed; `null` clears the bio or the photo. Nothing
  // is saved unless all of it passes.
  async updatePublic(
    user: Identity,
    data: {
      name?: string;
      bio?: string | null;
      image?: string | null;
      cover?: string | null;
    },
    now = new Date(),
  ): Promise<Profile> {
    const nickname =
      data.name === undefined
        ? undefined
        : await this.nicknameChange(user, data.name, now);
    if (data.image) {
      const violations = imageViolations(data.image);
      if (violations.length > 0)
        throw apiError(HttpStatus.BAD_REQUEST, violations);
    }
    if (data.cover) {
      const violations = coverViolations(data.cover);
      if (violations.length > 0)
        throw apiError(HttpStatus.BAD_REQUEST, violations);
      if (
        isPremiumCover(data.cover) &&
        !(await this.premium.isPremium(user.id, now))
      )
        throw premiumRequiredException('choosing a premium cover');
    }
    // What is stored is what the server decoded and wrote itself.
    const image = data.image
      ? await normalizedOrThrow(data.image, PHOTO_MAX_SIDE_PX)
      : data.image;
    const cover = data.cover
      ? await normalizedOrThrow(data.cover, COVER_MAX_SIDE_PX)
      : data.cover;
    const { bio } = data;
    const result = await this.profileRepository.updatePublic(user.id, {
      ...(bio !== undefined && { bio }),
      ...(image !== undefined && { image }),
      ...(nickname && { nickname }),
      ...(cover !== undefined && { profileCover: cover }),
    });
    // Someone took the same nickname, or another request changed it, between
    // the check and the save.
    if (typeof result === 'string')
      throw apiError(HttpStatus.BAD_REQUEST, [result]);
    return this.profileFrom(result, user.id, now);
  }

  /**
   * Checks a nickname sent with the profile. The same one as now is no
   * change (null); a new one must follow the rules, be free, and come at least
   * 30 days after the last change (ADR-0025).
   */
  private async nicknameChange(
    user: Identity,
    nickname: string,
    now: Date,
  ): Promise<NicknameChange | null> {
    const row = await this.profileRepository.getRow(user.id);
    if (!row) throw new NotFoundException('User not found');
    if (nickname === row.name) return null;

    const violation = nicknameViolation(nickname);
    if (violation) throw apiError(HttpStatus.BAD_REQUEST, [violation]);
    if (nicknameChangeableFrom(row.nicknameChangedAt, now)) {
      throw apiError(HttpStatus.BAD_REQUEST, ['NICKNAME_CHANGE_TOO_SOON']);
    }
    if (await this.profileRepository.isNicknameTaken(nickname, user.id)) {
      throw apiError(HttpStatus.BAD_REQUEST, ['NICKNAME_TAKEN']);
    }
    return {
      nickname,
      changedAt: now,
      previousChangeAtMost: nicknamePreviousChangeAtMost(now),
    };
  }

  // The private details and what friends see, whichever of the two
  // came, in one write: the edit form never saves only half of them. The
  // switches only take effect for friends.
  async updatePrivate(
    user: Identity,
    data: {
      details?: { gender: Gender; birthYear: number };
      friendVisibility?: FriendVisibility;
    },
    now = new Date(),
  ): Promise<Profile> {
    if (data.details) {
      const saved = await this.profileRepository.getRow(user.id);
      if (!saved) throw new NotFoundException('User not found');
      if (isBirthYearLocked(saved.birthYear, data.details.birthYear)) {
        throw apiError(HttpStatus.CONFLICT, ['BIRTH_YEAR_LOCKED']);
      }
      const violations = privateDetailsViolations(
        data.details.gender,
        data.details.birthYear,
        now,
      );
      if (violations.length > 0)
        throw apiError(HttpStatus.BAD_REQUEST, violations);
    }
    if (data.details || data.friendVisibility) {
      await this.profileRepository.updatePrivate(user.id, {
        ...data.details,
        ...data.friendVisibility,
      });
    }
    return this.getProfile(user);
  }

  async updateActivities(
    user: Identity,
    items: readonly InterestInput[],
  ): Promise<Profile> {
    await this.onboardingService.replaceActivities(user, items);
    return this.getProfile(user);
  }

  // Without a travel radius the saved one stays, or a first address takes the
  // default.
  async updateLocation(
    user: Identity,
    { travelRadiusKm, ...address }: HomeAddress & { travelRadiusKm?: number },
  ): Promise<Profile> {
    const saved = await this.onboardingService.getOnboarding(user);
    await this.onboardingService.replaceLocation(user, {
      address,
      travelRadiusKm:
        travelRadiusKm ?? saved.travelRadiusKm ?? TRAVEL_RADIUS_DEFAULT_KM,
    });
    return this.getProfile(user);
  }

  // No rule beyond the DTO's: any of the app's languages, any time.
  async updateLanguage(user: Identity, language: Language): Promise<void> {
    await this.profileRepository.updateLanguage(user.id, language);
  }

  // Removes the home address, the temporary place and the travel radius in
  // one go.
  async removeLocation(user: Identity): Promise<Profile> {
    await this.profileRepository.clearLocation(user.id);
    return this.getProfile(user);
  }

  // Everyone, for the administration (visibility matrix: Superadmin).
  listUsersForAdministration(
    query: AdminListQuery,
  ): Promise<AdminPage<AdminUserListItem>> {
    return this.profileRepository.listForAdministration(query);
  }

  // The account and the whole profile, private fields included.
  async getUserForAdministration(userId: string): Promise<AdminUserDetail> {
    const account = await this.profileRepository.getAccount(userId);
    if (!account) throw new NotFoundException('User not found');
    return { account, profile: await this.getProfileOf(userId) };
  }
}
