import { Group } from '@/modules/group/domain/group';
import { GroupsService } from '@/modules/group/services/groups.service';
import {
  MembershipRequest,
  MY_MEMBERSHIP_REQUESTS_PAGE_SIZE,
} from '@/modules/membership-request/domain/membership-request';
import { MembershipRequestRepository } from '@/modules/membership-request/repositories/membership-request.repository';
import { NotificationsService } from '@/modules/notification/services/notifications.service';
import { Identity } from '@/shared/auth/domain/identity';
import { UserBlockVisibility } from '@/shared/user-block/user-block-visibility';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mock, MockProxy } from 'jest-mock-extended';
import { MembershipRequestsService } from './membership-requests.service';

// Nobody is blocked here; blocks have tests of their own.
const noBlocks = (): MockProxy<UserBlockVisibility> => {
  const blocks = mock<UserBlockVisibility>();
  blocks.hiddenFor.mockResolvedValue([]);
  blocks.hiddenFrom.mockResolvedValue([]);
  blocks.blockedBy.mockResolvedValue([]);
  return blocks;
};

const user = { id: 'u1' } as Identity;
const admin = { id: 'admin' } as Identity;
const now = new Date('2030-01-01T12:00:00Z');
const applicant = {
  name: 'Fresh Duckling',
  image: null,
  bio: 'Florbal hraju od školy.',
  hasVerifiedEmail: true,
};

const aGroup = (overrides: Partial<Group> = {}): Group => ({
  id: 'g1',
  name: 'Čtvrteční florbalisté',
  description: 'Test',
  locationName: 'Praha 8',
  usualSchedule: null,
  tagline: null,
  visibility: 'PUBLIC',
  status: 'ACTIVE',
  createdAt: now,
  activity: {
    id: 'a1',
    name: 'Florbal',
    icon: 'florbal',
    defaultMinParticipants: 6,
    defaultMaxParticipants: 12,
  },
  memberCount: 5,
  isActive: false,
  approvalMode: 'APPROVAL',
  meetingDays: [],
  latitude: null,
  longitude: null,
  nextEvent: null,
  ...overrides,
});

const aRequest = (
  overrides: Partial<MembershipRequest> = {},
): MembershipRequest => ({
  id: 'r1',
  groupId: 'g1',
  userId: 'u1',
  status: 'PENDING',
  message: null,
  requestedAt: now,
  decidedAt: null,
  decisionMessage: null,
  ...overrides,
});

// The `violations` codes of a refused request.
const violationsOf = async (promise: Promise<unknown>): Promise<unknown> => {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(BadRequestException);
  return (
    (error as BadRequestException).getResponse() as {
      violations: unknown;
    }
  ).violations;
};

describe('MembershipRequestsService', () => {
  const setup = (
    requests: MembershipRequest[] = [],
  ): {
    repository: MockProxy<MembershipRequestRepository>;
    groups: MockProxy<GroupsService>;
    notifications: MockProxy<NotificationsService>;
    service: MembershipRequestsService;
  } => {
    const repository = mock<MembershipRequestRepository>();
    const groups = mock<GroupsService>();
    const notifications = mock<NotificationsService>();
    groups.getPublicGroup.mockResolvedValue(aGroup());
    groups.assertPublicGroup.mockResolvedValue(aGroup());
    groups.getManagedGroup.mockResolvedValue(aGroup());
    groups.getMemberRole.mockResolvedValue(null);
    groups.getAdminIds.mockResolvedValue(['owner', 'admin']);
    repository.getRequestsOf.mockResolvedValue(requests);
    repository.getApplicantProfile.mockResolvedValue(applicant);
    return {
      repository,
      groups,
      notifications,
      service: new MembershipRequestsService(
        repository,
        groups,
        notifications,
        noBlocks(),
      ),
    };
  };

  describe('joining a group that lets anyone in (ADR-0028)', () => {
    // Joining needs a verified e-mail, like founding a group.
    const verifiedUser = { id: 'u1', emailVerified: true } as Identity;

    const open = (
      setupResult: ReturnType<typeof setup>,
      overrides: Partial<Group> = {},
    ) => {
      setupResult.groups.assertPublicGroup.mockResolvedValue(
        aGroup({ approvalMode: 'OPEN', ...overrides }),
      );
      setupResult.groups.getMemberRole.mockResolvedValue(null);
      setupResult.groups.addMember.mockResolvedValue(true);
      setupResult.repository.getRequestsOf.mockResolvedValue([]);
    };

    it('adds the person at once', async () => {
      const setupResult = setup();
      open(setupResult);

      await setupResult.service.joinOpenGroup(verifiedUser, 'g1');

      expect(setupResult.groups.addMember).toHaveBeenCalledWith('g1', 'u1');
    });

    it('sends a group that decides on requests to the request', async () => {
      const setupResult = setup();
      open(setupResult);
      setupResult.groups.assertPublicGroup.mockResolvedValue(aGroup());

      await expect(
        setupResult.service.joinOpenGroup(verifiedUser, 'g1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(setupResult.groups.addMember).not.toHaveBeenCalled();
    });

    // ADR-0014: a rejection is final for the group, open or not.
    it('refuses someone who was rejected before', async () => {
      const setupResult = setup();
      open(setupResult);
      setupResult.repository.getRequestsOf.mockResolvedValue([
        aRequest({ status: 'REJECTED' }),
      ]);

      await expect(
        violationsOf(setupResult.service.joinOpenGroup(verifiedUser, 'g1')),
      ).resolves.toContain('REJECTED_BEFORE');
      expect(setupResult.groups.addMember).not.toHaveBeenCalled();
    });

    it('refuses a member', async () => {
      const setupResult = setup();
      open(setupResult);
      setupResult.groups.getMemberRole.mockResolvedValue('MEMBER');

      await expect(
        violationsOf(setupResult.service.joinOpenGroup(verifiedUser, 'g1')),
      ).resolves.toContain('IS_MEMBER');
    });

    it('asks for a verified e-mail first', async () => {
      const setupResult = setup();
      open(setupResult);

      await expect(
        setupResult.service.joinOpenGroup(user, 'g1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(setupResult.groups.addMember).not.toHaveBeenCalled();
    });

    it('closes a request that still waits', async () => {
      const setupResult = setup();
      open(setupResult);
      setupResult.repository.getRequestsOf.mockResolvedValue([
        aRequest({ status: 'PENDING' }),
      ]);

      await setupResult.service.joinOpenGroup(verifiedUser, 'g1');

      expect(setupResult.repository.withdrawPending).toHaveBeenCalledWith(
        'g1',
        'u1',
        expect.any(Date),
      );
    });
  });

  describe('asking to join', () => {
    it('creates a waiting request for the signed-in user', async () => {
      const { repository, service } = setup();
      const request = aRequest({ message: 'Ahoj' });
      repository.createPending.mockResolvedValue(request);

      await expect(service.requestMembership(user, 'g1', 'Ahoj')).resolves.toBe(
        request,
      );
      expect(repository.createPending).toHaveBeenCalledWith({
        groupId: 'g1',
        userId: 'u1',
        message: 'Ahoj',
      });
    });

    // ADR-0015: the founder and the admins have a decision to make.
    it('tells the founder and the admins about the waiting request', async () => {
      const { repository, notifications, service } = setup();
      repository.createPending.mockResolvedValue(aRequest());

      await service.requestMembership(user, 'g1');

      expect(notifications.notifyNewMembershipRequest).toHaveBeenCalledWith({
        group: aGroup(),
        adminIds: ['owner', 'admin'],
        applicant: user,
      });
    });

    // ADR-0028: an open group has nothing to decide; the person joins directly.
    it('refuses a request to a group that lets anyone in', async () => {
      const { groups, repository, service } = setup();
      groups.getPublicGroup.mockResolvedValue(aGroup({ approvalMode: 'OPEN' }));

      await expect(
        service.requestMembership(user, 'g1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(repository.createPending).not.toHaveBeenCalled();
    });

    it('refuses a group that is not public and active', async () => {
      const { groups, repository, service } = setup();
      groups.getPublicGroup.mockRejectedValue(new NotFoundException());

      await expect(
        service.requestMembership(user, 'g1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.createPending).not.toHaveBeenCalled();
    });

    it('refuses a member', async () => {
      const { groups, repository, notifications, service } = setup();
      groups.getMemberRole.mockResolvedValue('MEMBER');

      await expect(
        violationsOf(service.requestMembership(user, 'g1')),
      ).resolves.toEqual(['IS_MEMBER']);
      expect(repository.createPending).not.toHaveBeenCalled();
      expect(notifications.notifyNewMembershipRequest).not.toHaveBeenCalled();
    });

    it('refuses anyone rejected before (ADR-0014)', async () => {
      const { repository, service } = setup([
        aRequest({ status: 'REJECTED', decidedAt: now }),
      ]);

      await expect(
        violationsOf(service.requestMembership(user, 'g1')),
      ).resolves.toEqual(['REJECTED_BEFORE']);
      expect(repository.createPending).not.toHaveBeenCalled();
    });

    it('reports a request sent at the same moment from another window', async () => {
      const { repository, service } = setup();
      repository.createPending.mockResolvedValue(null);

      await expect(
        violationsOf(service.requestMembership(user, 'g1')),
      ).resolves.toEqual(['ALREADY_REQUESTED']);
    });
  });

  it('tells the user their current request, whether they may ask and what admins see of them', async () => {
    const pending = aRequest();
    const { repository, service } = setup([pending]);

    await expect(service.getMyRequestState(user, 'g1')).resolves.toEqual({
      request: pending,
      violations: ['ALREADY_REQUESTED'],
      applicant,
    });
    expect(repository.getApplicantProfile).toHaveBeenCalledWith('u1');
  });

  describe('withdrawing', () => {
    it('withdraws the pending request of the signed-in user', async () => {
      const { repository, service } = setup();
      repository.withdrawPending.mockResolvedValue(true);

      await service.withdrawMyRequest(user, 'g1', now);
      expect(repository.withdrawPending).toHaveBeenCalledWith('g1', 'u1', now);
    });

    it('reports nothing to withdraw as not found', async () => {
      const { repository, service } = setup();
      repository.withdrawPending.mockResolvedValue(false);

      await expect(
        service.withdrawMyRequest(user, 'g1', now),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('the overview of my requests', () => {
    it("pages a section of the signed-in user's own requests", async () => {
      const { repository, service } = setup();
      const page = { items: [], nextCursor: null };
      repository.listRequestsOfUser.mockResolvedValue(page);

      await expect(service.listMyRequests(user, 'history', 'r9')).resolves.toBe(
        page,
      );
      expect(repository.listRequestsOfUser).toHaveBeenCalledWith(
        'u1',
        'history',
        MY_MEMBERSHIP_REQUESTS_PAGE_SIZE,
        'r9',
      );
    });
  });

  describe('the admin side', () => {
    it('lists the waiting requests to an admin', async () => {
      const { groups, repository, service } = setup();
      repository.getPendingRequests.mockResolvedValue([]);

      await expect(service.getPendingRequests(admin, 'g1')).resolves.toEqual(
        [],
      );
      expect(groups.getManagedGroup).toHaveBeenCalledWith('g1', admin);
    });

    it('answers anyone who does not manage the group with not found', async () => {
      const { groups, repository, service } = setup();
      groups.getManagedGroup.mockRejectedValue(new NotFoundException());

      await expect(
        service.getPendingRequests(user, 'g1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.approveRequest(user, 'g1', 'r1', undefined, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getPendingRequests).not.toHaveBeenCalled();
      expect(repository.approvePending).not.toHaveBeenCalled();
    });

    it('reports a request from another group as not found', async () => {
      const { repository, service } = setup();
      repository.getRequest.mockResolvedValue(null);

      await expect(
        service.approveRequest(admin, 'g1', 'r-elsewhere', undefined, now),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getRequest).toHaveBeenCalledWith('g1', 'r-elsewhere');
    });

    it('approves a waiting request with the message', async () => {
      const { repository, notifications, service } = setup();
      const approved = aRequest({
        status: 'APPROVED',
        decidedAt: now,
        decisionMessage: 'Vítej',
      });
      repository.getRequest.mockResolvedValue(aRequest());
      repository.approvePending.mockResolvedValue(approved);

      await expect(
        service.approveRequest(admin, 'g1', 'r1', 'Vítej', now),
      ).resolves.toBe(approved);
      expect(repository.approvePending).toHaveBeenCalledWith({
        groupId: 'g1',
        requestId: 'r1',
        message: 'Vítej',
        decidedById: admin.id,
        at: now,
      });
      // ADR-0015: the applicant hears the outcome.
      expect(notifications.notifyMembershipRequestDecided).toHaveBeenCalledWith(
        {
          group: aGroup(),
          request: approved,
          decision: 'APPROVED',
          decidedBy: admin,
        },
      );
    });

    it('refuses to decide in a cancelled group', async () => {
      const { groups, repository, service } = setup();
      groups.getManagedGroup.mockResolvedValue(aGroup({ status: 'CANCELLED' }));
      repository.getRequest.mockResolvedValue(aRequest());

      await expect(
        violationsOf(service.approveRequest(admin, 'g1', 'r1', undefined, now)),
      ).resolves.toEqual(['GROUP_CANCELLED']);
      expect(repository.approvePending).not.toHaveBeenCalled();
    });

    it('refuses a request that no longer waits', async () => {
      const { repository, service } = setup();
      repository.getRequest.mockResolvedValue(
        aRequest({ status: 'WITHDRAWN', decidedAt: now }),
      );

      await expect(
        violationsOf(service.rejectRequest(admin, 'g1', 'r1', undefined, now)),
      ).resolves.toEqual(['NOT_PENDING']);
      expect(repository.rejectPending).not.toHaveBeenCalled();
    });

    it('reports what changed between the read and the write', async () => {
      const { repository, notifications, service } = setup();
      repository.getRequest.mockResolvedValue(aRequest());
      repository.approvePending.mockResolvedValue('APPLICANT_IS_MEMBER');
      repository.rejectPending.mockResolvedValue(null);

      await expect(
        violationsOf(service.approveRequest(admin, 'g1', 'r1', undefined, now)),
      ).resolves.toEqual(['APPLICANT_IS_MEMBER']);
      await expect(
        violationsOf(service.rejectRequest(admin, 'g1', 'r1', undefined, now)),
      ).resolves.toEqual(['NOT_PENDING']);
      expect(
        notifications.notifyMembershipRequestDecided,
      ).not.toHaveBeenCalled();
    });

    it('rejects a waiting request with the message', async () => {
      const { repository, notifications, service } = setup();
      const rejected = aRequest({
        status: 'REJECTED',
        decidedAt: now,
        decisionMessage: 'Plno',
      });
      repository.getRequest.mockResolvedValue(aRequest());
      repository.rejectPending.mockResolvedValue(rejected);

      await expect(
        service.rejectRequest(admin, 'g1', 'r1', 'Plno', now),
      ).resolves.toBe(rejected);
      expect(repository.rejectPending).toHaveBeenCalledWith({
        groupId: 'g1',
        requestId: 'r1',
        message: 'Plno',
        decidedById: admin.id,
        at: now,
      });
      expect(notifications.notifyMembershipRequestDecided).toHaveBeenCalledWith(
        {
          group: aGroup(),
          request: rejected,
          decision: 'REJECTED',
          decidedBy: admin,
        },
      );
    });
  });

  // The administration reads the requests of any group.
  describe('getPendingRequestsForAdministration', () => {
    it('reads the requests without asking who manages the group', async () => {
      const { repository, groups, service } = setup();
      groups.getGroupForAdministration.mockResolvedValue({
        group: aGroup(),
        members: [],
      });
      repository.getPendingRequests.mockResolvedValue([]);

      await expect(
        service.getPendingRequestsForAdministration('g1'),
      ).resolves.toEqual([]);
      expect(groups.getManagedGroup).not.toHaveBeenCalled();
    });

    it('is not found for an unknown group', async () => {
      const { repository, groups, service } = setup();
      groups.getGroupForAdministration.mockRejectedValue(
        new NotFoundException('Group not found'),
      );

      await expect(
        service.getPendingRequestsForAdministration('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getPendingRequests).not.toHaveBeenCalled();
    });
  });
});
