import { NotificationsService } from '@/modules/notification/services/notifications.service';
import {
  likesLeftOf,
  nextPragueDayStartOf,
  PARTNER_DECK_PAGE_SIZE,
  PARTNER_FREE_LIKES_PER_DAY,
  PARTNER_PASS_HIDES_MS,
  PartnerAllowance,
  PartnerCard,
  partnerDeckViolations,
  PartnerSettings,
  partnerSettingsViolations,
  PartnerSwipeDirection,
  PartnerSwipeResult,
  partnerSwipeViolations,
  PartnerViolation,
  pragueDayStartOf,
  showsGenderOf,
} from '@/modules/partner/domain/partner';
import {
  PartnerDeckQuery,
  PartnerRepository,
  PartnerUserRow,
} from '@/modules/partner/repositories/partner.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { Gender } from '@/shared/auth/registration/registration';
import { apiError } from '@/shared/http/api-error';
import { shownCover } from '@/shared/premium/premium-cover';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

const VIOLATION_MESSAGES: Record<PartnerViolation, string> = {
  LIMIT_REACHED: 'No "Chci hrát spolu" is left today without premium',
  GENDER_MISSING: 'The profile has no gender to show',
  GENDER_NOT_SHOWN: 'Filtering by gender needs showing your own',
};

const violationsError = (violations: PartnerViolation[]): HttpException =>
  apiError(HttpStatus.BAD_REQUEST, violations, {
    messages: VIOLATION_MESSAGES,
  });

/** The deck and what goes with it, in one answer. */
export type PartnerDeck = {
  settings: PartnerSettings;
  allowance: PartnerAllowance;
  // Empty when the feature is off, there is no home, or the limit is used up.
  cards: PartnerCard[];
};

export type PartnerSwipe = {
  result: PartnerSwipeResult;
  allowance: PartnerAllowance;
};

// ADR-0044: "Najdi parťáka". Who is in the deck is decided here and in
// one query, never by the client; who swipes is the session.
@Injectable()
export class PartnerService {
  constructor(
    private readonly repository: PartnerRepository,
    private readonly premium: PremiumStatus,
    private readonly blocks: UserBlockVisibility,
    private readonly notifications: NotificationsService,
  ) {}

  async getSettings(user: Identity): Promise<PartnerSettings> {
    return settingsOf(await this.loadUser(user));
  }

  async updateSettings(
    user: Identity,
    input: { isEnabled: boolean; showsGender: boolean },
    now: Date = new Date(),
  ): Promise<PartnerSettings> {
    const row = await this.loadUser(user);
    const violations = partnerSettingsViolations(input, row.gender);
    if (violations.length > 0) throw violationsError(violations);
    await this.repository.updateSettings(user.id, {
      // Switching on again keeps the first moment; off forgets it.
      enabledAt: input.isEnabled ? (row.partnerSearchEnabledAt ?? now) : null,
      showsGender: input.showsGender,
    });
    return this.getSettings(user);
  }

  async getDeck(
    user: Identity,
    filter: { gender?: Gender },
    now: Date = new Date(),
  ): Promise<PartnerDeck> {
    const row = await this.loadUser(user);
    const settings = settingsOf(row);
    const violations = partnerDeckViolations(filter, settings);
    if (violations.length > 0) throw violationsError(violations);
    const allowance = await this.allowanceOf(user, now);
    if (!row.partnerSearchEnabledAt || !row.home || allowance.likesLeft === 0) {
      return { settings, allowance, cards: [] };
    }
    const candidates = await this.repository.findCandidates({
      ...(await this.deckQueryOf(user, row.home, row.travelRadiusKm, now)),
      gender: filter.gender,
      limit: PARTNER_DECK_PAGE_SIZE,
    });
    const cards = await this.repository.loadCards(user.id, candidates);
    const premium = await this.premium.premiumAmong(
      cards.map((card) => card.id),
      now,
    );
    return {
      settings,
      allowance,
      cards: cards.map((card) => ({
        ...card,
        cover: shownCover(card.cover, premium.has(card.id)),
        isPremium: premium.has(card.id),
      })),
    };
  }

  /**
   * Swipes a person in the deck. Anyone else, as far as the swiper knows,
   * does not exist (404). A like the other one gave already makes them
   * friends, and both hear of it.
   */
  async swipe(
    user: Identity,
    targetId: string,
    direction: PartnerSwipeDirection,
    now: Date = new Date(),
  ): Promise<PartnerSwipe> {
    const row = await this.loadUser(user);
    const home = row.home;
    if (!row.partnerSearchEnabledAt || !home) {
      throw apiError(HttpStatus.CONFLICT, ['PARTNER_SEARCH_OFF']);
    }
    const isPremium = await this.premium.isPremium(user.id, now);
    const dayStart = pragueDayStartOf(now);
    const likesToday = await this.repository.countLikesSince(user.id, dayStart);
    const violations = partnerSwipeViolations(direction, {
      isPremium,
      likesToday,
    });
    if (violations.length > 0) throw violationsError(violations);

    const outcome = await this.repository.swipe({
      swiperId: user.id,
      targetId,
      direction,
      likeLimit: isPremium ? null : PARTNER_FREE_LIKES_PER_DAY,
      dayStart,
      now,
      // Inside the swipe's transaction, so a block or a switch-off that lands
      // meanwhile stops the match. The blocks are read fresh.
      isStillInDeck: async (tx) => {
        const query = await this.deckQueryOf(
          user,
          home,
          row.travelRadiusKm,
          now,
        );
        const [candidate] = await this.repository.findCandidates(
          { ...query, onlyUserId: targetId, limit: 1 },
          tx,
        );
        return candidate !== undefined;
      },
    });
    if (outcome.kind === 'GONE') throw new NotFoundException('User not found');
    // Another request used the last like meanwhile.
    if (outcome.kind === 'LIMIT_REACHED') {
      throw violationsError(['LIMIT_REACHED']);
    }
    if (outcome.kind === 'MATCHED' && outcome.isNew) {
      await this.notifications.notifyPartnerMatch({
        pair: [{ id: user.id }, { id: targetId }],
      });
    }
    return {
      result: outcome.kind,
      allowance: await this.allowanceOf(user, now, isPremium),
    };
  }

  private async allowanceOf(
    user: Identity,
    now: Date,
    isPremium?: boolean,
  ): Promise<PartnerAllowance> {
    const [premium, likesToday] = await Promise.all([
      isPremium ?? this.premium.isPremium(user.id, now),
      this.repository.countLikesSince(user.id, pragueDayStartOf(now)),
    ]);
    return {
      likesLeft: likesLeftOf(premium, likesToday),
      likesPerDay: PARTNER_FREE_LIKES_PER_DAY,
      resetsAt: nextPragueDayStartOf(now),
    };
  }

  // Everyone a block stands between, whoever made it and either way: neither
  // side may meet the other in the deck.
  private async deckQueryOf(
    user: Identity,
    home: NonNullable<PartnerUserRow['home']>,
    radiusKm: number,
    now: Date,
  ): Promise<Omit<PartnerDeckQuery, 'gender' | 'onlyUserId' | 'limit'>> {
    const [muted, notHearing] = await Promise.all([
      this.blocks.mutedFor(user.id),
      this.blocks.notHearingFrom(user.id),
    ]);
    return {
      viewerId: user.id,
      home,
      radiusKm,
      excludedUserIds: [...new Set([...muted, ...notHearing])],
      passesSince: new Date(now.getTime() - PARTNER_PASS_HIDES_MS),
    };
  }

  private async loadUser(user: Identity): Promise<PartnerUserRow> {
    const row = await this.repository.findUser(user.id);
    if (!row) throw new NotFoundException('User not found');
    return row;
  }
}

const settingsOf = (row: PartnerUserRow): PartnerSettings => ({
  isEnabled: row.partnerSearchEnabledAt !== null,
  showsGender: showsGenderOf(row),
  hasGender: row.gender !== null,
  hasHome: row.home !== null,
});
