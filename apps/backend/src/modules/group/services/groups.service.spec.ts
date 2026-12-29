import { ActivitiesService } from '@/modules/activity/services/activities.service';
import { FriendRelation } from '@/modules/friendship/domain/friendship';
import { FriendshipService } from '@/modules/friendship/services/friendship.service';
import {
  DISCOVER_PAGE_SIZE,
  Group,
  GroupMember,
  GroupRole,
  NEARBY_GROUPS_LIMIT,
  SIMILAR_GROUPS_LIMIT,
} from '@/modules/group/domain/group';
import { FREE_OWNED_GROUPS_LIMIT } from '@/modules/group/domain/group-limit';
import { GroupRepository } from '@/modules/group/repositories/group.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { PremiumStatus } from '@/shared/premium/premium-status';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { GroupsService } from './groups.service';

// Nobody is blocked here; blocks have tests of their own.
const noBlocks = (): MockProxy<UserBlockVisibility> => {
  const blocks = mock<UserBlockVisibility>();
  blocks.hiddenFor.mockResolvedValue([]);
  blocks.hiddenFrom.mockResolvedValue([]);
  return blocks;
};

const aGroup = (overrides: Partial<Group> = {}): Group => ({
  id: 'g1',
  name: 'Čtvrteční florbalisté',
  description: 'Hrajeme každý čtvrtek.',
  locationName: 'Praha 8',
  usualSchedule: 'Čtvrtky 19:00',
  tagline: null,
  visibility: 'PUBLIC',
  status: 'ACTIVE',
  createdAt: new Date('2026-01-01T12:00:00Z'),
  activity: {
    id: 'a1',
    name: 'Florbal',
    icon: 'florbal',
    defaultMinParticipants: 8,
    defaultMaxParticipants: 12,
  },
  memberCount: 1,
  isActive: false,
  approvalMode: 'APPROVAL',
  meetingDays: [],
  latitude: null,
  longitude: null,
  nextEvent: null,
  ...overrides,
});

const input = {
  name: 'Čtvrteční florbalisté',
  activityId: 'a1',
  description: 'Hrajeme každý čtvrtek.',
  locationName: 'Praha 8',
  latitude: 50.1297,
  longitude: 14.4421,
};

describe('GroupsService', () => {
  const setup = (
    isActivityAvailable = true,
  ): {
    repository: MockProxy<GroupRepository>;
    premium: MockProxy<PremiumStatus>;
    service: GroupsService;
  } => {
    const repository = mock<GroupRepository>();
    repository.removeMember.mockResolvedValue(true);
    const activities = mock<ActivitiesService>();
    activities.isAvailable.mockResolvedValue(isActivityAvailable);
    const friendship = mock<FriendshipService>();
    friendship.relationsWith.mockImplementation((_viewerId, ids) =>
      Promise.resolve(
        new Map(
          ids.map((id): [string, FriendRelation] => [
            id,
            id === 'friend' ? 'friends' : 'none',
          ]),
        ),
      ),
    );
    const premium = mock<PremiumStatus>();
    premium.premiumAmong.mockResolvedValue(new Set());
    return {
      repository,
      premium,
      service: new GroupsService(
        repository,
        activities,
        friendship,
        noBlocks(),
        premium,
      ),
    };
  };

  // ADR-0015: who is told about a new request to join.
  it('names the founder and the admins as the group’s managers', async () => {
    const { repository, service } = setup();
    repository.listAdminIds.mockResolvedValue(['owner', 'admin']);

    await expect(service.getAdminIds('g1')).resolves.toEqual([
      'owner',
      'admin',
    ]);
    expect(repository.listAdminIds).toHaveBeenCalledWith('g1');
  });

  it('makes the signed-in user the owner of the new group', async () => {
    const { repository, service } = setup();
    const created = aGroup();
    repository.createGroupWithOwner.mockResolvedValue(created);

    await expect(
      service.createGroup({ id: 'u1', emailVerified: true } as Identity, input),
    ).resolves.toEqual(created);
    expect(repository.createGroupWithOwner).toHaveBeenCalledWith(
      { ...input, ownerId: 'u1' },
      FREE_OWNED_GROUPS_LIMIT,
    );
  });

  // ADR-0054
  it('refuses another group without premium and names the one there is', async () => {
    const { repository, service } = setup();
    const groups = [{ id: 'g1', name: 'Letenští florbalisté' }];
    repository.createGroupWithOwner.mockResolvedValue(null);
    repository.listOwnedGroups.mockResolvedValue(groups);

    const error = await service
      .createGroup({ id: 'u1', emailVerified: true } as Identity, input)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      violations: ['GROUP_LIMIT_REACHED'],
      details: { limit: FREE_OWNED_GROUPS_LIMIT, groups },
    });
    expect(repository.listOwnedGroups).toHaveBeenCalledWith('u1');
  });

  it('founds any number of groups with premium', async () => {
    const { repository, premium, service } = setup();
    premium.isPremium.mockResolvedValue(true);
    repository.createGroupWithOwner.mockResolvedValue(aGroup());

    await service.createGroup(
      { id: 'u1', emailVerified: true } as Identity,
      input,
    );

    expect(repository.createGroupWithOwner).toHaveBeenCalledWith(
      expect.anything(),
      null,
    );
  });

  it('refuses an unverified e-mail and founds nothing', async () => {
    const { repository, service } = setup();

    const error = await service
      .createGroup({ id: 'u1', emailVerified: false } as Identity, input)
      .then(
        () => null,
        (caught: unknown) => caught,
      );

    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      (error as BadRequestException).getResponse() as { violations: unknown },
    ).toMatchObject({ violations: ['EMAIL_NOT_VERIFIED'] });
    expect(repository.createGroupWithOwner).not.toHaveBeenCalled();
  });

  it('refuses an activity that does not exist or is retired', async () => {
    const { repository, service } = setup(false);

    await expect(
      service.createGroup({ id: 'u1', emailVerified: true } as Identity, input),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createGroupWithOwner).not.toHaveBeenCalled();
  });

  it('reports a missing group as not found', async () => {
    const { repository, service } = setup();
    repository.getGroupById.mockResolvedValue(null);

    await expect(service.getPublicGroup('nope')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('shows a public active group', async () => {
    const { repository, service } = setup();
    const group = aGroup();
    repository.getGroupById.mockResolvedValue(group);

    await expect(service.getPublicGroup('g1')).resolves.toBe(group);
  });

  // A group's next event is not shown when the one who runs it is
  // blocked from the viewer, so the repository is told who to leave out.
  it('leaves the events of blocked people out of the group it shows', async () => {
    const repository = mock<GroupRepository>();
    repository.getGroupById.mockResolvedValue(aGroup());
    repository.getMemberRole.mockResolvedValue(null);
    repository.listAdminIds.mockResolvedValue([]);
    const blocks = mock<UserBlockVisibility>();
    blocks.hiddenFor.mockResolvedValue(['blocker']);
    const service = new GroupsService(
      repository,
      mock<ActivitiesService>(),
      mock<FriendshipService>(),
      blocks,
      mock<PremiumStatus>(),
    );

    await service.getPublicGroup('g1', { id: 'u1' } as Identity);

    expect(repository.getGroupById).toHaveBeenCalledWith('g1', ['blocker']);
  });

  it.each([
    ['private', { visibility: 'PRIVATE' as const }],
    ['cancelled', { status: 'CANCELLED' as const }],
  ])('hides a %s group as not found', async (_name, overrides) => {
    const { repository, service } = setup();
    repository.getGroupById.mockResolvedValue(aGroup(overrides));

    await expect(service.getPublicGroup('g1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reports the role of a member, or none', async () => {
    const { repository, service } = setup();
    repository.getMemberRole.mockResolvedValue('MEMBER');

    await expect(service.getMemberRole('g1', 'u1')).resolves.toBe('MEMBER');
    expect(repository.getMemberRole).toHaveBeenCalledWith('g1', 'u1');
  });

  describe('changing a group (ADR-0028)', () => {
    it('lets an admin change it, and nobody else', async () => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.updateGroup.mockResolvedValue(
        aGroup({ approvalMode: 'OPEN' }),
      );
      repository.getMemberRole.mockResolvedValue('ADMIN');
      const admin = { id: 'u1' } as Identity;

      await service.updateGroup('g1', admin, { approvalMode: 'OPEN' });
      expect(repository.updateGroup).toHaveBeenCalledWith('g1', {
        approvalMode: 'OPEN',
      });

      repository.getMemberRole.mockResolvedValue('MEMBER');
      await expect(
        service.updateGroup('g1', admin, { approvalMode: 'APPROVAL' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    // ADR-0028: the pin must not disagree with the name of the place.
    it.each([
      [{ locationName: 'Brno' }],
      [{ latitude: 49.2 }],
      [{ locationName: 'Brno', latitude: 49.2 }],
    ])('refuses a place without all of its parts: %j', async (place) => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.getMemberRole.mockResolvedValue('OWNER');

      await expect(
        service.updateGroup('g1', { id: 'u1' } as Identity, place),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateGroup).not.toHaveBeenCalled();
    });

    // `PartialType` lets null through; only the tagline and the schedule can go.
    it.each([
      [{ locationName: null, latitude: null, longitude: null }],
      [{ name: null }],
      [{ approvalMode: null }],
    ])('refuses to take away what a group needs: %j', async (change) => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.getMemberRole.mockResolvedValue('OWNER');

      await expect(
        service.updateGroup(
          'g1',
          { id: 'u1' } as Identity,
          change as unknown as Parameters<typeof service.updateGroup>[2],
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.updateGroup).not.toHaveBeenCalled();
    });

    it('lets the tagline and the schedule be taken away', async () => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.getMemberRole.mockResolvedValue('OWNER');
      repository.updateGroup.mockResolvedValue(aGroup());

      await service.updateGroup('g1', { id: 'u1' } as Identity, {
        tagline: null,
        usualSchedule: null,
      });

      expect(repository.updateGroup).toHaveBeenCalledWith('g1', {
        tagline: null,
        usualSchedule: null,
      });
    });

    it('takes a whole place', async () => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.getMemberRole.mockResolvedValue('OWNER');
      repository.updateGroup.mockResolvedValue(aGroup());
      const place = { locationName: 'Brno', latitude: 49.2, longitude: 16.6 };

      await service.updateGroup('g1', { id: 'u1' } as Identity, place);

      expect(repository.updateGroup).toHaveBeenCalledWith('g1', place);
    });
  });

  describe('managing a group', () => {
    const user = { id: 'u1', emailVerified: true } as Identity;

    it.each(['OWNER', 'ADMIN'] as const)(
      'gives a %s the group they manage',
      async (role) => {
        const { repository, service } = setup();
        const group = aGroup();
        repository.getGroupById.mockResolvedValue(group);
        repository.getMemberRole.mockResolvedValue(role);

        await expect(service.getManagedGroup('g1', user)).resolves.toBe(group);
      },
    );

    it.each([
      ['a member', 'MEMBER' as const],
      ['someone outside the group', null],
    ])('answers %s with not found', async (_name, role) => {
      const { repository, service } = setup();
      repository.getGroupById.mockResolvedValue(aGroup());
      repository.getMemberRole.mockResolvedValue(role);

      await expect(service.getManagedGroup('g1', user)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('lists the members to every member, not to outsiders', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockResolvedValue(null);

      await expect(service.listMembers('g1', user)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.listMembers).not.toHaveBeenCalled();

      repository.getMemberRole.mockResolvedValue('MEMBER');
      repository.listMembers.mockResolvedValue([]);
      await expect(service.listMembers('g1', user)).resolves.toEqual([]);
    });

    // The list says where the viewer stands with each member.
    it("gives each member the viewer's friendship to them and the premium badge", async () => {
      const { repository, premium, service } = setup();
      premium.premiumAmong.mockResolvedValue(new Set(['stranger']));
      repository.getMemberRole.mockResolvedValue('MEMBER');
      const member = (userId: string): GroupMember => ({
        userId,
        name: userId,
        image: null,
        role: 'MEMBER',
        joinedAt: new Date('2026-11-01T10:00:00Z'),
      });
      repository.listMembers.mockResolvedValue([
        member('friend'),
        member('stranger'),
      ]);
      await expect(service.listMembers('g1', user)).resolves.toEqual([
        expect.objectContaining({
          userId: 'friend',
          relation: 'friends',
          isPremium: false,
        }),
        expect.objectContaining({
          userId: 'stranger',
          relation: 'none',
          isPremium: true,
        }),
      ]);
      expect(premium.premiumAmong).toHaveBeenCalledWith(['friend', 'stranger']);
    });
  });

  describe('member management', () => {
    const user = { id: 'me', emailVerified: true } as Identity;
    const roles = (
      actor: GroupRole | null,
      target: GroupRole | null,
    ): ((groupId: string, userId: string) => Promise<GroupRole | null>) =>
      jest.fn((_groupId: string, userId: string) =>
        Promise.resolve(userId === 'me' ? actor : target),
      );

    it('lets an admin remove a member', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('ADMIN', 'MEMBER'));

      await service.removeMember('g1', user, 'other');

      expect(repository.removeMember).toHaveBeenCalledWith(
        'g1',
        'other',
        'MEMBER',
      );
    });

    it('refuses an admin removing another admin', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('ADMIN', 'ADMIN'));

      await expect(
        service.removeMember('g1', user, 'other'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.removeMember).not.toHaveBeenCalled();
    });

    it('answers someone outside the group with not found', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles(null, 'MEMBER'));

      await expect(
        service.removeMember('g1', user, 'other'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reports a target who is not a member as not found', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('OWNER', null));

      await expect(
        service.changeMemberRole('g1', user, 'other', 'ADMIN'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.setMemberRole).not.toHaveBeenCalled();
    });

    it('refuses acting on oneself', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockResolvedValue('OWNER');

      await expect(
        service.removeMember('g1', user, 'me'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.removeMember).not.toHaveBeenCalled();
    });

    it('lets the owner name an admin', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('OWNER', 'MEMBER'));
      const member = {
        userId: 'other',
        name: 'Jana',
        image: null,
        role: 'ADMIN' as const,
        joinedAt: new Date('2026-01-01T12:00:00Z'),
      };
      repository.setMemberRole.mockResolvedValue(member);

      await expect(
        service.changeMemberRole('g1', user, 'other', 'ADMIN'),
      ).resolves.toBe(member);
      expect(repository.setMemberRole).toHaveBeenCalledWith(
        'g1',
        'other',
        'ADMIN',
        'MEMBER',
      );
    });

    it('refuses an admin naming an admin', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('ADMIN', 'MEMBER'));

      await expect(
        service.changeMemberRole('g1', user, 'other', 'ADMIN'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.setMemberRole).not.toHaveBeenCalled();
    });

    it('reports a role that changed after the check as a conflict', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('OWNER', 'MEMBER'));
      repository.setMemberRole.mockResolvedValue(null);

      await expect(
        service.changeMemberRole('g1', user, 'other', 'ADMIN'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    // Two admins remove the same member: the second finds the job done.
    it('treats removing a member who is already gone as done', async () => {
      const { repository, service } = setup();
      repository.getMemberRole
        .mockResolvedValueOnce('ADMIN')
        .mockResolvedValueOnce('MEMBER')
        .mockResolvedValueOnce(null);
      repository.removeMember.mockResolvedValue(false);

      await expect(
        service.removeMember('g1', user, 'other'),
      ).resolves.toBeUndefined();
    });

    it('reports a member who left during a role change as not found', async () => {
      const { repository, service } = setup();
      repository.getMemberRole
        .mockResolvedValueOnce('OWNER')
        .mockResolvedValueOnce('MEMBER')
        .mockResolvedValueOnce(null);
      repository.setMemberRole.mockResolvedValue(null);

      await expect(
        service.changeMemberRole('g1', user, 'other', 'ADMIN'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reports a removal that matched nobody as a conflict', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('ADMIN', 'MEMBER'));
      repository.removeMember.mockResolvedValue(false);

      await expect(
        service.removeMember('g1', user, 'other'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('reports a new owner who left after the check as not found', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('OWNER', 'MEMBER'));
      repository.transferOwnership.mockResolvedValue('TARGET_NOT_MEMBER');

      await expect(
        service.transferOwnership('g1', user, 'other'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses a hand-over when another one was faster', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('OWNER', 'MEMBER'));
      repository.transferOwnership.mockResolvedValue('NOT_OWNER');

      await expect(
        service.transferOwnership('g1', user, 'other'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('lets the owner hand the group over', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('OWNER', 'MEMBER'));
      repository.transferOwnership.mockResolvedValue('TRANSFERRED');

      await service.transferOwnership('g1', user, 'other');

      expect(repository.transferOwnership).toHaveBeenCalledWith(
        'g1',
        'me',
        'other',
      );
    });

    it('refuses an admin handing the group over', async () => {
      const { repository, service } = setup();
      repository.getMemberRole.mockImplementation(roles('ADMIN', 'MEMBER'));

      await expect(
        service.transferOwnership('g1', user, 'other'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.transferOwnership).not.toHaveBeenCalled();
    });
  });

  it('lets a member leave', async () => {
    const { repository, service } = setup();
    repository.getMemberRole.mockResolvedValue('MEMBER');

    await service.leaveGroup('g1', 'u1');

    expect(repository.removeMember).toHaveBeenCalledWith('g1', 'u1', {
      not: 'OWNER',
    });
  });

  it('lets an admin leave too', async () => {
    const { repository, service } = setup();
    repository.getMemberRole.mockResolvedValue('ADMIN');

    await service.leaveGroup('g1', 'u1');

    expect(repository.removeMember).toHaveBeenCalledWith('g1', 'u1', {
      not: 'OWNER',
    });
  });

  it('treats a second leave of the same group as done', async () => {
    const { repository, service } = setup();
    repository.getMemberRole
      .mockResolvedValueOnce('MEMBER')
      .mockResolvedValueOnce(null);
    repository.removeMember.mockResolvedValue(false);

    await expect(service.leaveGroup('g1', 'u1')).resolves.toBeUndefined();
  });

  it('reports a leave that matched nobody as a conflict', async () => {
    const { repository, service } = setup();
    repository.getMemberRole.mockResolvedValue('MEMBER');
    repository.removeMember.mockResolvedValue(false);

    await expect(service.leaveGroup('g1', 'u1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('keeps the owner in the group', async () => {
    const { repository, service } = setup();
    repository.getMemberRole.mockResolvedValue('OWNER');

    await expect(service.leaveGroup('g1', 'u1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.removeMember).not.toHaveBeenCalled();
  });

  it('refuses to remove someone who is not a member', async () => {
    const { repository, service } = setup();
    repository.getMemberRole.mockResolvedValue(null);

    await expect(service.leaveGroup('g1', 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repository.removeMember).not.toHaveBeenCalled();
  });

  describe('similar groups', () => {
    const user = { id: 'u1', emailVerified: true } as Identity;
    const now = new Date('2030-01-10T12:00:00Z');

    it('orders by where the signed-in user is now', async () => {
      const { repository, service } = setup();
      const similar = [aGroup({ id: 'g2' })];
      const position = { latitude: 50.08, longitude: 14.42 };
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.getUserPosition.mockResolvedValue(position);
      repository.listSimilarGroups.mockResolvedValue(similar);

      await expect(service.listSimilarGroups('g1', user, now)).resolves.toBe(
        similar,
      );
      expect(repository.getUserPosition).toHaveBeenCalledWith('u1', now);
      expect(repository.listSimilarGroups).toHaveBeenCalledWith(
        'g1',
        'u1',
        position,
        SIMILAR_GROUPS_LIMIT,
        [],
      );
    });

    it('has no place to order by for a visitor', async () => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(aGroup());
      repository.listSimilarGroups.mockResolvedValue([]);

      await expect(
        service.listSimilarGroups('g1', undefined, now),
      ).resolves.toEqual([]);
      expect(repository.getUserPosition).not.toHaveBeenCalled();
      expect(repository.listSimilarGroups).toHaveBeenCalledWith(
        'g1',
        undefined,
        null,
        SIMILAR_GROUPS_LIMIT,
        [],
      );
    });

    it.each([
      ['missing', null],
      ['cancelled', aGroup({ status: 'CANCELLED' })],
    ])('is not found for a %s group', async (_, group) => {
      const { repository, service } = setup();
      repository.getGroupAccess.mockResolvedValue(group);

      await expect(
        service.listSimilarGroups('g1', user, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.listSimilarGroups).not.toHaveBeenCalled();
    });
  });

  describe('nearby groups', () => {
    const user = { id: 'u1', emailVerified: true } as Identity;
    const now = new Date('2026-10-18T10:00:00Z');

    it('searches the city of the signed-in user', async () => {
      const { repository, service } = setup();
      const nearby = [aGroup()];
      repository.getUserCity.mockResolvedValue(' Praha ');
      repository.listGroupsInCity.mockResolvedValue(nearby);

      await expect(service.listNearbyGroups(user, now)).resolves.toEqual({
        city: 'Praha',
        groups: nearby,
      });
      expect(repository.getUserCity).toHaveBeenCalledWith('u1', now);
      expect(repository.listGroupsInCity).toHaveBeenCalledWith(
        'u1',
        'Praha',
        NEARBY_GROUPS_LIMIT,
        [],
      );
    });

    it.each([null, '', '   '])(
      'does not search without a city (%p)',
      async (city) => {
        const { repository, service } = setup();
        repository.getUserCity.mockResolvedValue(city);

        await expect(service.listNearbyGroups(user, now)).resolves.toEqual({
          city: null,
          groups: [],
        });
        expect(repository.listGroupsInCity).not.toHaveBeenCalled();
      },
    );
  });

  it('pages discoverable groups for the signed-in user', async () => {
    const { repository, service } = setup();
    const page = { items: [aGroup()], nextCursor: null };
    repository.listDiscoverableGroups.mockResolvedValue(page);

    await expect(
      service.discoverGroups(
        { id: 'u1', emailVerified: true } as Identity,
        'g0',
      ),
    ).resolves.toEqual(page);
    expect(repository.listDiscoverableGroups).toHaveBeenCalledWith(
      'u1',
      DISCOVER_PAGE_SIZE,
      'g0',
      { activityIds: [] },
      [],
    );
  });

  it('pages every discoverable group for a visitor', async () => {
    const { repository, service } = setup();
    repository.listDiscoverableGroups.mockResolvedValue({
      items: [],
      nextCursor: null,
    });

    await service.discoverGroups(undefined);
    expect(repository.listDiscoverableGroups).toHaveBeenCalledWith(
      undefined,
      DISCOVER_PAGE_SIZE,
      undefined,
      { activityIds: [] },
      [],
    );
  });

  it('passes the filter of the discover list on', async () => {
    const { repository, service } = setup();
    repository.listDiscoverableGroups.mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    const filter = { activityIds: ['a1'], search: 'volej', location: 'Praha' };

    await service.discoverGroups(undefined, undefined, filter);
    expect(repository.listDiscoverableGroups).toHaveBeenCalledWith(
      undefined,
      DISCOVER_PAGE_SIZE,
      undefined,
      filter,
      [],
    );
  });

  // Private and cancelled groups too.
  describe('getGroupForAdministration', () => {
    it('returns a private group with its members', async () => {
      const { repository, service } = setup();
      const group = aGroup({ visibility: 'PRIVATE', status: 'CANCELLED' });
      repository.getGroupById.mockResolvedValue(group);
      repository.listMembers.mockResolvedValue([]);

      await expect(service.getGroupForAdministration('g1')).resolves.toEqual({
        group,
        members: [],
      });
    });

    it('is not found for an unknown group', async () => {
      const { repository, service } = setup();
      repository.getGroupById.mockResolvedValue(null);

      await expect(
        service.getGroupForAdministration('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.listMembers).not.toHaveBeenCalled();
    });
  });
});
