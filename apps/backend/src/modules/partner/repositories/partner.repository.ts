import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import {
  friendPairLockKey,
  friendPairOf,
} from '@/modules/friendship/domain/friendship';
import { TRAVEL_RADIUS_DEFAULT_KM } from '@/modules/onboarding/domain/onboarding';
import {
  distanceBandOf,
  PARTNER_DISTANCE_BAND_LIMITS_KM,
  PartnerCard,
  PartnerSwipeDirection,
} from '@/modules/partner/domain/partner';
import { Gender } from '@/shared/auth/registration/registration';
import { Injectable } from '@nestjs/common';

type Tx = Prisma.TransactionClient;

/** A card as stored, before the premium badge is added. */
export type StoredPartnerCard = Omit<PartnerCard, 'isPremium'>;

/** The searcher's own row, as far as the feature needs it. */
export type PartnerUserRow = {
  partnerSearchEnabledAt: Date | null;
  partnerShowsGender: boolean;
  gender: Gender | null;
  home: { latitude: number; longitude: number } | null;
  travelRadiusKm: number;
};

/** Who the deck may hold; the service fills it, the query reads it. */
export type PartnerDeckQuery = {
  viewerId: string;
  home: { latitude: number; longitude: number };
  radiusKm: number;
  // Friends are left out by the query; these are the blocks either way.
  excludedUserIds: string[];
  gender?: Gender;
  // Passes made after this still hide the person.
  passesSince: Date;
  // Only this person, to check that a swipe is about someone in the deck.
  onlyUserId?: string;
  limit: number;
};

type CandidateRow = { id: string; sharedCount: number; distanceKm: number };

export type SwipeOutcome =
  | { kind: 'LIMIT_REACHED' }
  // The person left the deck meanwhile (blocked, switched off, reported).
  | { kind: 'GONE' }
  | { kind: 'PASSED' }
  | { kind: 'LIKED' }
  // `isNew`: this swipe made the friendship (and tells both).
  | { kind: 'MATCHED'; isNew: boolean };

// Great-circle distance in km from the viewer's home to the person's, `u`.
const distanceKmSql = ({
  latitude,
  longitude,
}: PartnerDeckQuery['home']): Prisma.Sql =>
  Prisma.sql`(2 * 6371 * asin(sqrt(least(1,
    power(sin(radians(u."homeLatitude"::float8 - ${latitude}::float8) / 2), 2)
    + cos(radians(${latitude}::float8)) * cos(radians(u."homeLatitude"::float8))
      * power(sin(radians(u."homeLongitude"::float8 - ${longitude}::float8) / 2), 2)))))`;

// The place of the distance's band among PARTNER_DISTANCE_BANDS. The deck is
// ordered by it, not by the km: its order says no more of the distance than
// the card does.
const distanceBandSql = (distance: Prisma.Sql): Prisma.Sql =>
  Prisma.sql`(CASE ${Prisma.join(
    PARTNER_DISTANCE_BAND_LIMITS_KM.map(
      (limit, index) =>
        Prisma.sql`WHEN ${distance} <= ${limit}::float8 THEN ${index}::int`,
    ),
    ' ',
  )} ELSE ${PARTNER_DISTANCE_BAND_LIMITS_KM.length}::int END)`;

// ADR-0044: the deck of "Najdi parťáka" and the swipes. The only place
// that reads homes for it; a card never carries more than the distance band.
@Injectable()
export class PartnerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findUser(userId: string): Promise<PartnerUserRow | null> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        partnerSearchEnabledAt: true,
        partnerShowsGender: true,
        gender: true,
        homeLatitude: true,
        homeLongitude: true,
        travelRadiusKm: true,
      },
    });
    if (!row) return null;
    return {
      partnerSearchEnabledAt: row.partnerSearchEnabledAt,
      partnerShowsGender: row.partnerShowsGender,
      gender: row.gender,
      home:
        row.homeLatitude !== null && row.homeLongitude !== null
          ? {
              latitude: row.homeLatitude.toNumber(),
              longitude: row.homeLongitude.toNumber(),
            }
          : null,
      travelRadiusKm: row.travelRadiusKm ?? TRAVEL_RADIUS_DEFAULT_KM,
    };
  }

  async updateSettings(
    userId: string,
    settings: { enabledAt: Date | null; showsGender: boolean },
  ): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        partnerSearchEnabledAt: settings.enabledAt,
        partnerShowsGender: settings.showsGender,
      },
    });
  }

  countLikesSince(
    swiperId: string,
    since: Date,
    tx: Tx = this.prisma,
  ): Promise<number> {
    return tx.partnerSwipe.count({
      where: { swiperId, direction: 'LIKE', createdAt: { gte: since } },
    });
  }

  /**
   * The people in the viewer's deck, in its order: the most activities in
   * common first, then the nearest band of distance. Not the viewer's
   * friends, not anyone the viewer liked, passed lately or reported.
   */
  async findCandidates(
    query: PartnerDeckQuery,
    tx: Tx = this.prisma,
  ): Promise<CandidateRow[]> {
    const { viewerId, excludedUserIds } = query;
    const distance = distanceKmSql(query.home);
    const genderSql = query.gender
      ? Prisma.sql`AND u."partnerShowsGender" AND u."gender" = ${query.gender}::"gender"`
      : Prisma.empty;
    const onlySql = query.onlyUserId
      ? Prisma.sql`AND u."id" = ${query.onlyUserId}`
      : Prisma.empty;
    const rows = await tx.$queryRaw<CandidateRow[]>`
      SELECT u."id",
        count(DISTINCT ua."activityId")::int AS "sharedCount",
        ${distance} AS "distanceKm"
      FROM "user" u
      JOIN "user_activity" ua ON ua."userId" = u."id"
        AND ua."activityId" IN (SELECT mine."activityId" FROM "user_activity" mine
          WHERE mine."userId" = ${viewerId})
      WHERE u."status" = 'ACTIVE'
        AND u."id" <> ${viewerId}
        AND u."id" <> ALL(${excludedUserIds})
        AND u."partnerSearchEnabledAt" IS NOT NULL
        AND u."homeLatitude" IS NOT NULL AND u."homeLongitude" IS NOT NULL
        AND ${distance} <= ${query.radiusKm}::float8
        AND NOT EXISTS (SELECT 1 FROM "friendship" f
          WHERE (f."userAId" = ${viewerId} AND f."userBId" = u."id")
             OR (f."userAId" = u."id" AND f."userBId" = ${viewerId}))
        AND NOT EXISTS (SELECT 1 FROM "partner_swipe" s
          WHERE s."swiperId" = ${viewerId} AND s."targetId" = u."id"
            AND (s."direction" = 'LIKE' OR s."createdAt" > ${query.passesSince}))
        AND NOT EXISTS (SELECT 1 FROM "report" r
          WHERE r."reporterId" = ${viewerId} AND r."targetUserId" = u."id")
        ${genderSql}
        ${onlySql}
      GROUP BY u."id"
      ORDER BY "sharedCount" DESC, ${distanceBandSql(distance)} ASC, u."id" ASC
      LIMIT ${query.limit}`;
    return rows;
  }

  /** The cards of the candidates, in the order given. */
  async loadCards(
    viewerId: string,
    candidates: CandidateRow[],
  ): Promise<StoredPartnerCard[]> {
    if (candidates.length === 0) return [];
    const ids = candidates.map((candidate) => candidate.id);
    const [users, mine, theirs, myGroups] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          name: true,
          image: true,
          profileCover: true,
          bio: true,
          gender: true,
          partnerShowsGender: true,
        },
      }),
      this.prisma.userActivity.findMany({
        where: { userId: viewerId },
        select: { activityId: true },
      }),
      this.prisma.userActivity.findMany({
        where: { userId: { in: ids } },
        select: {
          userId: true,
          activity: {
            select: {
              id: true,
              name: true,
              icon: true,
              defaultMinParticipants: true,
              defaultMaxParticipants: true,
            },
          },
          level: { select: { id: true, name: true } },
        },
        orderBy: { activity: { name: 'asc' } },
      }),
      this.prisma.groupMembership.findMany({
        where: { userId: viewerId, group: { status: 'ACTIVE' } },
        select: { groupId: true },
      }),
    ]);
    const myActivityIds = new Set(mine.map((row) => row.activityId));
    const groups = await this.prisma.groupMembership.findMany({
      where: {
        userId: { in: ids },
        groupId: { in: myGroups.map((row) => row.groupId) },
      },
      select: { userId: true, group: { select: { id: true, name: true } } },
      orderBy: { group: { name: 'asc' } },
    });
    const byId = new Map(users.map((user) => [user.id, user]));
    return candidates.flatMap((candidate) => {
      const user = byId.get(candidate.id);
      if (!user) return [];
      return [
        {
          id: user.id,
          name: user.name,
          image: user.image,
          cover: user.profileCover,
          bio: user.bio,
          sharedActivities: theirs
            .filter(
              (row) =>
                row.userId === user.id && myActivityIds.has(row.activity.id),
            )
            .map((row) => ({ activity: row.activity, level: row.level })),
          distance: distanceBandOf(Number(candidate.distanceKm)),
          sharedGroups: groups
            .filter((row) => row.userId === user.id)
            .map((row) => row.group),
          gender: user.partnerShowsGender ? user.gender : null,
        },
      ];
    });
  }

  /**
   * Records the swipe and, when the other one liked back already, makes the
   * two friends, all in one transaction. The swiper's lock keeps two requests
   * at once from going over the daily limit; the pair's lock lets two likes at
   * once see each other, so exactly one of them makes the friendship. Under
   * that lock the person is checked to be in the deck still: a block takes the
   * same lock to end the friendship, so it either stops the match here or ends
   * the friendship right after it.
   */
  swipe(data: {
    swiperId: string;
    targetId: string;
    direction: PartnerSwipeDirection;
    // null: no limit (premium).
    likeLimit: number | null;
    dayStart: Date;
    now: Date;
    // Asked inside the transaction, under the pair's lock.
    isStillInDeck: (tx: Tx) => Promise<boolean>;
  }): Promise<SwipeOutcome> {
    const { swiperId, targetId, direction, now } = data;
    const pair = friendPairOf(swiperId, targetId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`partner:${swiperId}`}, 0))`;
      if (direction === 'LIKE' && data.likeLimit !== null) {
        const likes = await this.countLikesSince(swiperId, data.dayStart, tx);
        if (likes >= data.likeLimit) return { kind: 'LIMIT_REACHED' };
      }
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${friendPairLockKey(pair)}, 0))`;
      if (!(await data.isStillInDeck(tx))) return { kind: 'GONE' };
      await tx.partnerSwipe.upsert({
        where: { swiperId_targetId: { swiperId, targetId } },
        create: { swiperId, targetId, direction, createdAt: now },
        update: { direction, createdAt: now },
      });
      if (direction === 'PASS') return { kind: 'PASSED' };
      const back = await tx.partnerSwipe.findUnique({
        where: {
          swiperId_targetId: { swiperId: targetId, targetId: swiperId },
        },
        select: { direction: true },
      });
      if (back?.direction !== 'LIKE') return { kind: 'LIKED' };
      const existing = await tx.friendship.findUnique({
        where: { userAId_userBId: pair },
        select: { userAId: true },
      });
      if (existing) return { kind: 'MATCHED', isNew: false };
      await tx.friendship.create({ data: pair });
      // ADR-0026: no pending request may stay beside a friendship.
      await tx.friendRequest.updateMany({
        where: {
          status: 'PENDING',
          OR: [
            { senderId: swiperId, recipientId: targetId },
            { senderId: targetId, recipientId: swiperId },
          ],
        },
        data: { status: 'ACCEPTED', decidedAt: now },
      });
      return { kind: 'MATCHED', isNew: true };
    });
  }
}
