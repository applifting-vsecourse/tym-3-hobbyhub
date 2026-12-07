import { PrismaService } from '@/core/prisma/prisma.service';
import {
  GroupInvitationStatus,
  GroupRole,
  GroupStatus,
  Prisma,
  GroupInvitation as PrismaGroupInvitation,
  RequestStatus,
} from '@/generated/prisma/client';
import { GroupInvitation } from '@/modules/group-invitation/domain/group-invitation';
import { Injectable } from '@nestjs/common';

const mapToDomain = (invitation: PrismaGroupInvitation): GroupInvitation => ({
  id: invitation.id,
  groupId: invitation.groupId,
  email: invitation.email,
  status: invitation.status,
  createdAt: invitation.createdAt,
  expiresAt: invitation.expiresAt,
});

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

// Why an acceptance did not happen, once the transaction looked: the
// invitation stopped waiting meanwhile, or the person is a member already.
export type AcceptOutcome = 'ACCEPTED' | 'INVALID' | 'IS_MEMBER';

// What became of a new invitation: sent, over the group's daily limit once
// counted under the lock, or beaten by another one for the same address.
export type ReplaceOutcome =
  | { kind: 'SENT'; invitation: GroupInvitation }
  | { kind: 'DAILY_LIMIT' }
  | { kind: 'CONFLICT' };

// One group's invitations are counted and created one at a time, so two at
// the same moment cannot both pass the daily limit.
const dailyLimitLockKey = (groupId: string): string =>
  `group-invitation-limit:${groupId}`;

@Injectable()
export class GroupInvitationRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The account with this address, if any. Addresses compare case-blind. */
  async findUserIdByEmail(email: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  /** The address of a person picked in the search; null when there is none. */
  async findUserEmail(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return user?.email ?? null;
  }

  countSentSince(
    groupId: string,
    since: Date,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<number> {
    return tx.groupInvitation.count({
      where: { groupId, createdAt: { gt: since } },
    });
  }

  /**
   * A new invitation, replacing the one still waiting for the same address.
   * CONFLICT when another one was created for it at the same moment: the
   * partial unique index `group_invitation_one_pending_key` settles that.
   *
   * `dailyLimit` counts the group's invitations under a lock in the same
   * transaction (ADR-0045). `alongside` runs in it too: the e-mail is queued
   * there, so the old link dies only if the new one is on its way; when it
   * throws, nothing changes.
   */
  async replacePending(
    data: {
      groupId: string;
      email: string;
      tokenHash: string;
      invitedById: string;
      at: Date;
      expiresAt: Date;
    },
    options: {
      dailyLimit?: { since: Date; isUnder: (sent: number) => boolean };
      alongside?: (tx: Prisma.TransactionClient) => Promise<void>;
    } = {},
  ): Promise<ReplaceOutcome> {
    const { dailyLimit, alongside } = options;
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dailyLimit) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${dailyLimitLockKey(data.groupId)}, 0))`;
          const sent = await this.countSentSince(
            data.groupId,
            dailyLimit.since,
            tx,
          );
          if (!dailyLimit.isUnder(sent)) return { kind: 'DAILY_LIMIT' };
        }
        await tx.groupInvitation.updateMany({
          where: {
            groupId: data.groupId,
            email: data.email,
            status: GroupInvitationStatus.PENDING,
          },
          data: { status: GroupInvitationStatus.REVOKED, decidedAt: data.at },
        });
        const invitation = await tx.groupInvitation.create({
          data: {
            groupId: data.groupId,
            email: data.email,
            tokenHash: data.tokenHash,
            invitedById: data.invitedById,
            createdAt: data.at,
            expiresAt: data.expiresAt,
          },
        });
        await alongside?.(tx);
        return { kind: 'SENT', invitation: mapToDomain(invitation) };
      });
    } catch (error) {
      if (isUniqueViolation(error)) return { kind: 'CONFLICT' };
      throw error;
    }
  }

  /** The invitation of a link, whatever its status; only for this group. */
  async findByTokenHash(
    groupId: string,
    tokenHash: string,
  ): Promise<GroupInvitation | null> {
    const invitation = await this.prisma.groupInvitation.findFirst({
      where: { groupId, tokenHash },
    });
    return invitation ? mapToDomain(invitation) : null;
  }

  /** The invitation still waiting for this address, from the bell. */
  async findPendingForEmail(
    groupId: string,
    email: string,
    now: Date,
  ): Promise<GroupInvitation | null> {
    const invitation = await this.prisma.groupInvitation.findFirst({
      where: {
        groupId,
        email,
        status: GroupInvitationStatus.PENDING,
        expiresAt: { gt: now },
      },
    });
    return invitation ? mapToDomain(invitation) : null;
  }

  /**
   * The acceptance, the membership and the end of a waiting request to join,
   * in one transaction. The write is conditional, so a second acceptance, an
   * expiry or the group's cancellation in the meantime returns INVALID; an
   * existing membership rolls it all back as IS_MEMBER.
   */
  async accept(data: {
    invitationId: string;
    userId: string;
    at: Date;
  }): Promise<AcceptOutcome> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const invitation = await tx.groupInvitation.findUnique({
          where: { id: data.invitationId },
          select: { groupId: true },
        });
        if (!invitation) return 'INVALID';
        const { count } = await tx.groupInvitation.updateMany({
          where: {
            id: data.invitationId,
            status: GroupInvitationStatus.PENDING,
            expiresAt: { gt: data.at },
            group: { status: GroupStatus.ACTIVE },
          },
          data: {
            status: GroupInvitationStatus.ACCEPTED,
            decidedAt: data.at,
            decidedById: data.userId,
          },
        });
        if (count === 0) return 'INVALID';
        await tx.groupMembership.create({
          data: {
            groupId: invitation.groupId,
            userId: data.userId,
            role: GroupRole.MEMBER,
            joinedAt: data.at,
          },
        });
        // ADR-0045: the invitation decides what the request asked for.
        await tx.membershipRequest.updateMany({
          where: {
            groupId: invitation.groupId,
            userId: data.userId,
            status: RequestStatus.PENDING,
          },
          data: { status: RequestStatus.APPROVED, decidedAt: data.at },
        });
        return 'ACCEPTED';
      });
    } catch (error) {
      if (isUniqueViolation(error)) return 'IS_MEMBER';
      throw error;
    }
  }

  /** False when it no longer waits: used, replaced or expired meanwhile. */
  async decline(data: {
    invitationId: string;
    userId: string;
    at: Date;
  }): Promise<boolean> {
    const { count } = await this.prisma.groupInvitation.updateMany({
      where: {
        id: data.invitationId,
        status: GroupInvitationStatus.PENDING,
        expiresAt: { gt: data.at },
      },
      data: {
        status: GroupInvitationStatus.DECLINED,
        decidedAt: data.at,
        decidedById: data.userId,
      },
    });
    return count > 0;
  }
}
